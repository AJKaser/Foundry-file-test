import { chromium } from 'playwright';
import fs from 'node:fs/promises';

const browser = await chromium.launch({ headless: true, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const context = await browser.newContext({ acceptDownloads: true, permissions: ['microphone'] });
const page = await context.newPage();
const errors = [];
function makeWav(seconds = 1) {
  const rate = 8000, samples = Math.floor(rate * seconds), data = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i++) data.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 440 * i / rate) * 1200), i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
page.on('pageerror', e => errors.push(e.stack || e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text() + ' @ ' + JSON.stringify(m.location())); });

try {
  await page.goto('http://127.0.0.1:4173/cartoon-studio/', { waitUntil: 'networkidle' });
  await page.waitForSelector('#stage');
  if (!(await page.locator('#stage').evaluate(el => el.width === 960 && el.height === 540))) throw new Error('Canvas did not initialize at its expected size.');
  await page.waitForFunction(async () => 'serviceWorker' in navigator && (await navigator.serviceWorker.getRegistrations()).length > 0, null, { timeout: 10000 });

  // Drag a real hand handle and verify inverse-kinematics updates the joint controls.
  await page.locator('#rigEdit').check();
  const handles = JSON.parse(await page.locator('#stage').getAttribute('data-rig-handles'));
  const hand = handles.Jackson.right;
  if (!hand || !Number.isFinite(hand.x) || !Number.isFinite(hand.y)) throw new Error('Direct rig handles were not rendered.');
  await page.locator('#stage').scrollIntoViewIfNeeded();
  let rect = await page.locator('#stage').boundingBox();
  let startX = rect.x + hand.x / 960 * rect.width, startY = rect.y + hand.y / 540 * rect.height;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 32, startY - 24, { steps: 4 });
  await page.mouse.up();
  if (Math.abs(Number(await page.locator('#rightArm').inputValue())) < 1) throw new Error('Dragging the hand did not update the shoulder joint. State: '+await page.locator('#stage').getAttribute('data-rig-drag-state')+'; sliders: '+JSON.stringify({arm:await page.locator('#rightArm').inputValue(),elbow:await page.locator('#rightElbow').inputValue()}));
  const foot = JSON.parse(await page.locator('#stage').getAttribute('data-rig-handles')).Jackson.leftFoot;
  if (!foot || !Number.isFinite(foot.x) || !Number.isFinite(foot.y)) throw new Error('Direct rig foot handles were not rendered.');
  rect = await page.locator('#stage').boundingBox();
  startX = rect.x + foot.x / 960 * rect.width; startY = rect.y + foot.y / 540 * rect.height;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX - 24, startY + 20, { steps: 4 });
  await page.mouse.up();
  if (Math.abs(Number(await page.locator('#leftLeg').inputValue())) < 1) throw new Error('Dragging the foot did not update the hip joint. State: '+await page.locator('#stage').getAttribute('data-rig-drag-state')+'; leg: '+await page.locator('#leftLeg').inputValue());
  await page.locator('#rigEdit').uncheck();

  await page.locator('#epTitle').fill('Automated Studio Test');
  await page.locator('#epTitle').dispatchEvent('change');
  await page.locator('#sceneName').fill('Opening Test Scene');
  await page.locator('#sceneName').dispatchEvent('change');
  await page.locator('#duration').fill('2');
  await page.locator('#duration').dispatchEvent('change');
  await page.locator('#script').fill('[0.2-0.8] JACKSON: Browser test dialogue.\n[1.0-1.6] DAVE: The duck has passed inspection.');
  await page.locator('#applyScript').click();
  const cueBlocks = page.locator('#dialogueTimeline .dialogueCue');
  if (await cueBlocks.count() !== 2) throw new Error('Dialogue timeline did not render both authored cues.');
  if (await cueBlocks.nth(0).getAttribute('data-start') !== '0.20') throw new Error('Dialogue timeline lost the explicit cue start time.');
  await cueBlocks.nth(1).click();
  if (Math.abs(Number(await page.locator('#keyTime').inputValue()) - 1) > 0.02) throw new Error('Selecting a dialogue cue did not move the timeline playhead.');
  await page.evaluate(() => updateDialogueTimeline(0.5));
  if (!(await cueBlocks.nth(0).evaluate(el => el.classList.contains('active')))) throw new Error('Dialogue timeline did not highlight the cue active at the playhead.');
  if (await cueBlocks.nth(1).evaluate(el => el.classList.contains('active'))) throw new Error('Dialogue timeline highlighted a cue outside its time range.');
  await page.evaluate(() => updateDialogueTimeline(1.2));
  if (!(await cueBlocks.nth(1).evaluate(el => el.classList.contains('active')))) throw new Error('Dialogue timeline did not switch the active cue at its start time.');
  await page.evaluate(() => updateDialogueTimeline(-1));
  await page.locator('#keyTime').evaluate(el => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  if (!(await page.locator('#status').innerText()).includes('Dialogue saved')) throw new Error('Dialogue save action failed.');

  // Verify camera shot selection and real microphone-recording workflow.
  await page.locator('#motion').selectOption('run');
  await page.locator('#motion').dispatchEvent('input');
  await page.locator('#camera').selectOption('jackson');
  await page.locator('#cameraZoom').evaluate(el => { el.value = '140'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#cameraPan').evaluate(el => { el.value = '65'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#keyTime').evaluate(el => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#saveCameraKey').click();
  await page.locator('#keyTime').evaluate(el => { el.value = '2'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#cameraZoom').evaluate(el => { el.value = '160'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#cameraPan').evaluate(el => { el.value = '-50'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#saveCameraKey').click();
  await page.locator('#keyTime').evaluate(el => { el.value = '1'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  if (Math.abs(Number(await page.locator('#cameraZoom').inputValue()) - 150) > 1 || Math.abs(Number(await page.locator('#cameraPan').inputValue()) - 7.5) > 1) throw new Error('Camera keyframes did not interpolate at the timeline playhead.');
  await page.locator('#keyTime').evaluate(el => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#camera').dispatchEvent('change');
  await page.locator('#transition').selectOption('fade');
  await page.locator('#transition').dispatchEvent('change');
  await page.locator('#posY').evaluate(el => { el.value = '350'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  // Verify editable character keyframes and their inclusion in project export.
  await page.locator('#keyTime').evaluate(el => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#addKey').click();
  await page.locator('#posX').evaluate(el => { el.value = '48'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#keyTime').evaluate(el => { el.value = '2'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#leftArm').evaluate(el => { el.value = '65'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#rightLeg').evaluate(el => { el.value = '-30'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#leftElbow').evaluate(el => { el.value = '42'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#rightElbow').evaluate(el => { el.value = '-35'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#leftKnee').evaluate(el => { el.value = '28'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#rightKnee').evaluate(el => { el.value = '-22'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#headAngle').evaluate(el => { el.value = '25'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#leftWrist').evaluate(el => { el.value = '32'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#rightWrist').evaluate(el => { el.value = '-24'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#addKey').click();
  const wristKeyCheck = await page.locator('#stage').evaluate(() => document.querySelector('#leftWrist').value + ',' + document.querySelector('#rightWrist').value);
  if (wristKeyCheck !== '32,-24') throw new Error('Wrist controls did not retain their authored values: ' + wristKeyCheck);
  await page.locator('#leftArm').evaluate(el => { el.value = '-40'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#rightLeg').evaluate(el => { el.value = '35'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#headAngle').evaluate(el => { el.value = '-20'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#keyTime').evaluate(el => { el.value = '2'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#addKey').click();
  if (await page.locator('#keyTrack .keyDot').count() !== 2) throw new Error('Character keyframe timeline did not retain two keys.');

  await page.locator('#propX').evaluate(el => { el.value = '68'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#backgroundFile').setInputFiles({ name: 'custom-backdrop.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jk9sAAAAASUVORK5CYII=', 'base64') });
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Custom background added'), null, { timeout: 10000 });
  await page.locator('#recordVoice').click();
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Recording human performance'));
  await page.waitForTimeout(900);
  await page.locator('#stopVoice').click();
  await page.waitForFunction(() => document.querySelector('#voiceState').textContent.includes('Human performance attached'), null, { timeout: 10000 });

  // Add an independently timed and leveled second audio track.
  await page.locator('#trackName').fill('Warehouse ambience');
  await page.locator('#trackOffset').fill('0.1');
  await page.locator('#trackVolume').fill('35');
  await page.locator('#trackPan').fill('-35');
  await page.locator('#trackFadeIn').fill('1.2');
  await page.locator('#trackFadeOut').fill('0.8');
  await page.locator('#trackFile').setInputFiles({ name: 'ambience.wav', mimeType: 'audio/wav', buffer: makeWav(2) });
  await page.locator('#addAudioTrack').click();
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Additional audio track added to this scene'), null, { timeout: 10000 });
  if (!(await page.locator('#audioTrackList').innerText()).includes('Warehouse ambience')) throw new Error('Additional audio track was not added to the scene: ' + await page.locator('#status').innerText());

  // Save the authored performance as a reusable clip, then apply it to another scene.
  await page.locator('#clipName').fill('Jackson entrance');
  await page.locator('#saveClip').click();
  if (!(await page.locator('#clipSummary').innerText()).includes('1 reusable clip')) throw new Error('Reusable animation clip was not saved.');
  await page.locator('#addScene').click();
  if (await page.locator('#sceneList button').count() !== 3) throw new Error('Add-scene action did not create a third scene.');
  await page.locator('#character').selectOption('Jackson');
  await page.locator('#keyTime').evaluate(el => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#clipSpeed').fill('2');
  await page.locator('#clipReverse').check();
  await page.locator('#applyClip').click();
  const appliedTimes = await page.locator('#keyTrack .keyDot').allTextContents();
  if (!appliedTimes.some(x => x.includes('0.0')) || !appliedTimes.some(x => x.includes('1.0'))) throw new Error('Animation clip speed/reverse transformation did not remap keyframe times: ' + appliedTimes.join(', '));
  if (!(await page.locator('#keySummary').innerText()).includes('2 keyframe')) throw new Error('Reusable animation clip did not apply its two keyframes to the new scene.');
  await page.locator('#sceneName').fill('Short Test Scene');
  await page.locator('#sceneName').dispatchEvent('change');
  await page.locator('#duration').fill('2');
  await page.locator('#duration').dispatchEvent('change');
  await page.locator('#save').click();
  if (!(await page.locator('#status').innerText()).includes('Project saved')) throw new Error('Local save failed.');

  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#load').click();
  if (await page.locator('#epTitle').inputValue() !== 'Automated Studio Test') throw new Error('Local save/load did not restore the episode title.');
  if (await page.locator('#sceneList button').count() !== 3) throw new Error('Local save/load did not restore scenes.');
  if (await page.locator('#motion').inputValue() !== 'run') throw new Error('Local save/load did not restore full-body motion selection.');
  if (await page.locator('#camera').inputValue() !== 'jackson') throw new Error('Local save/load did not restore the camera shot.');
  if (await page.locator('#cameraZoom').inputValue() !== '140' || await page.locator('#cameraPan').inputValue() !== '65') throw new Error('Local save/load did not restore adjustable camera framing.');
  if (!(await page.locator('#cameraKeySummary').innerText()).includes('2 camera keyframe')) throw new Error('Local save/load did not restore camera keyframes.');
  if (await page.locator('#transition').inputValue() !== 'fade') throw new Error('Local save/load did not restore the scene transition.');
  if (await page.locator('#posY').inputValue() !== '350') throw new Error('Local save/load did not restore vertical character placement.');
  if (await page.locator('#propX').inputValue() !== '68') throw new Error('Local save/load did not restore prop placement.');
  if (!(await page.locator('#voiceState').innerText()).includes('Human performance attached')) throw new Error('Local save/load did not restore recorded human audio.');
  if (!(await page.locator('#audioTrackList').innerText()).includes('Warehouse ambience')) throw new Error('Local save/load did not restore the additional audio track.');
  if (await page.locator('#clipSelect option').count() !== 1 || !(await page.locator('#clipSummary').innerText()).includes('1 reusable clip')) throw new Error('Local save/load did not restore the reusable animation library.');

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 10000 }),
    page.locator('#export').click()
  ]);
  const projectPath = await download.path();
  const project = JSON.parse(await fs.readFile(projectPath, 'utf8'));
  if (project.title !== 'Automated Studio Test' || project.scenes.length !== 3) throw new Error('JSON project export is incomplete.');
  if (!Array.isArray(project.animationClips) || project.animationClips.length !== 1 || project.animationClips[0].name !== 'Jackson entrance' || project.animationClips[0].keys.length !== 2) throw new Error('JSON export omitted the reusable animation clip library.');
  if (!project.scenes[2].keyframes.Jackson || project.scenes[2].keyframes.Jackson.length !== 2) throw new Error('Applied reusable animation clip was not included in the destination scene.');
  if (!project.scenes[0].script.includes('[0.2-0.8] JACKSON:') || !project.scenes[0].script.includes('[1.0-1.6] DAVE:')) throw new Error('JSON export omitted explicit dialogue cue timing.');
  if (project.scenes[0].chars.Jackson.motion !== 'run') throw new Error('JSON export omitted full-body motion selection.');
  if (project.scenes[0].camera !== 'jackson') throw new Error('JSON export omitted camera framing.');
  if (project.scenes[0].transition !== 'fade' || project.scenes[0].propX !== 68) throw new Error('JSON export omitted transition or prop staging.');
  if (project.scenes[0].cameraZoom !== 140 || project.scenes[0].cameraPan !== 65) throw new Error('JSON export omitted adjustable camera zoom or pan.');
  if (!Array.isArray(project.scenes[0].cameraKeyframes) || project.scenes[0].cameraKeyframes.length !== 2 || project.scenes[0].cameraKeyframes[1].zoom !== 160 || project.scenes[0].cameraKeyframes[1].pan !== -50) throw new Error('JSON export omitted animated camera keyframes.');
  if (project.scenes[0].chars.Jackson.y !== 350) throw new Error('JSON export omitted vertical character placement.');
  if (project.scenes[0].keyframes.Jackson[1].state.joints.leftArm !== 65 || project.scenes[0].keyframes.Jackson[1].state.joints.rightLeg !== -30) throw new Error('JSON export omitted articulated joint keyframe values.');
  if (project.scenes[0].keyframes.Jackson[1].state.joints.leftElbow !== 42 || project.scenes[0].keyframes.Jackson[1].state.joints.rightElbow !== -35 || project.scenes[0].keyframes.Jackson[1].state.joints.leftKnee !== 28 || project.scenes[0].keyframes.Jackson[1].state.joints.rightKnee !== -22) throw new Error('JSON export omitted independent elbow or knee keyframes.');
  if (project.scenes[0].keyframes.Jackson[1].state.joints.leftWrist !== 32 || project.scenes[0].keyframes.Jackson[1].state.joints.rightWrist !== -24) throw new Error('JSON export omitted independent wrist keyframes.');
  if (project.scenes[0].chars.Jackson.joints.leftWrist !== 32 || project.scenes[0].chars.Jackson.joints.rightWrist !== -24) throw new Error('JSON export omitted the current static wrist pose.');
  if (!project.scenes[0].keyframes || project.scenes[0].keyframes.Jackson.length !== 2) throw new Error('JSON export omitted character animation keyframes.');

  if (!(project.scenes[0].backgroundData || '').startsWith('data:image/png;')) throw new Error('JSON export omitted custom background artwork.');
  if (!(project.scenes[0].voiceData || project.scenes[0].audioData || '').startsWith('data:audio/')) throw new Error('JSON export omitted recorded human performance audio.');
  if (!Array.isArray(project.scenes[0].audioTracks) || project.scenes[0].audioTracks.length !== 1) throw new Error('JSON export omitted the additional audio track.');
  if (project.scenes[0].audioTracks[0].name !== 'Warehouse ambience' || project.scenes[0].audioTracks[0].offset !== 0.1 || project.scenes[0].audioTracks[0].volume !== 35) throw new Error('JSON export omitted audio track name, offset, or volume.');
  if (project.scenes[0].audioTracks[0].fadeIn !== 1.2 || project.scenes[0].audioTracks[0].fadeOut !== 0.8) throw new Error('JSON export omitted audio track fade envelopes.');
  if (project.scenes[0].audioTracks[0].pan !== -35) throw new Error('JSON export omitted stereo pan.');

  await page.locator('#import').click();
  await page.locator('#importFile').setInputFiles({
    name: 'roundtrip.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(project))
  });
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Project imported successfully.'));
  if (await page.locator('#sceneList button').count() !== 3) throw new Error('JSON project import did not restore scenes.');
  if (!(await page.locator('#audioTrackList').innerText()).includes('Warehouse ambience')) throw new Error('JSON import did not restore the additional audio track.');

  // Exercise the application's actual recording controls, then stop deliberately.
  const recordStatus = page.locator('#status');
  const rafState = await page.evaluate(() => ({ tickType: typeof window.tick, rafType: typeof window.requestAnimationFrame }));
  if (rafState.rafType !== 'function') throw new Error('Animation frame API unavailable: ' + JSON.stringify(rafState));
  await page.locator('#record').click();
  await page.waitForTimeout(1200);
  const startMessage = await recordStatus.innerText();
  if (!startMessage.includes('Recording full episode')) throw new Error('Video recording did not start: ' + startMessage);
  await page.locator('#record').click();
  await page.waitForSelector('#videoDownload', { timeout: 15000 });
  const [movie] = await Promise.all([
    page.waitForEvent('download', { timeout: 10000 }),
    page.locator('#videoDownload').click()
  ]);
  const moviePath = await movie.path();
  const movieStat = await fs.stat(moviePath);
  if (movieStat.size < 1000) throw new Error('Recorded video export is empty or too small: ' + movieStat.size + ' bytes.');

  // Re-open at a common iPhone viewport and verify the editor remains usable without horizontal overflow.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: 'networkidle' });
  const mobile = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
    canvasWidth: document.querySelector('#stage').getBoundingClientRect().width,
    canvasVisible: document.querySelector('#stage').getBoundingClientRect().height > 0,
    clipControls: !!document.querySelector('#saveClip') && !!document.querySelector('#applyClip'),
    audioFadeControls: !!document.querySelector('#trackFadeIn') && !!document.querySelector('#trackFadeOut') && !!document.querySelector('#trackPan'),
    clipTransformControls: !!document.querySelector('#clipSpeed') && !!document.querySelector('#clipReverse'),
    rigEditControl: !!document.querySelector('#rigEdit')
  }));
  if (mobile.content > mobile.viewport + 1) throw new Error('iPhone layout has horizontal overflow: ' + JSON.stringify(mobile));
  if (!mobile.canvasVisible || mobile.canvasWidth <= 0 || !mobile.clipControls || !mobile.audioFadeControls || !mobile.clipTransformControls || !mobile.rigEditControl) throw new Error('iPhone layout is missing key production controls: ' + JSON.stringify(mobile));
  await page.locator('#rigEdit').check();
  const rigTouchAction = await page.locator('#stage').evaluate(el => getComputedStyle(el).touchAction);
  if (rigTouchAction !== 'none') throw new Error('iPhone rig editing does not disable browser touch gestures during a drag: ' + rigTouchAction);
  await page.locator('#rigEdit').uncheck();
  if (errors.length) throw new Error('Browser console/runtime errors: ' + errors.join(' | '));
  console.log('PASS: page boot, canvas, service worker, direct inverse-kinematics hand and foot dragging, explicitly timed dialogue captions, camera framing, animated camera keyframe interpolation and persistence, reusable animation clip save/apply/speed/reverse/persistence, iPhone viewport layout, microphone recording, scene creation, local save/load, JSON multi-track audio export/import with fade envelopes and stereo panning, and MediaRecorder video export.');
  console.log('Video artifact bytes: ' + movieStat.size);
} finally {
  await browser.close();
}
