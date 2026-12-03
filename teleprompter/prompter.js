'use strict';

const byId = id => document.getElementById(id);
const reader = document.querySelector('.reader');
const filterButtons = [...document.querySelectorAll('[data-filter]')];
const start = byId('start');
const record = byId('record');
const readingWindow = byId('reading-window');
const progress = byId('progress');
const clipPicker = byId('clip-picker');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const takes = new Map();
const clipButtons = new Map();

let selected = clips[0];
let filter = 'All';
let phase = 'ready';
let elapsed = 0;
let startedAt;
let countdownEnd;
let tick;
let activeCue = -1;
let paragraphs = [];
let readingSize = 2.65;
let recorder;
let microphone;

function clockText(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

function setMessage(message) {
  byId('message').textContent = message;
}

function visibleClips() {
  return filter === 'All' ? clips : clips.filter(clip => clip.speaker === filter);
}

function recordingLocked() {
  return phase === 'arming' || phase === 'saving' || Boolean(recorder);
}

function renderControls() {
  const locked = recordingLocked();
  const playable = visibleClips();
  const index = playable.indexOf(selected);
  const busy = phase === 'arming' || phase === 'saving';
  reader.dataset.phase = phase;
  start.textContent = { countdown: 'Cancel', running: 'Pause', paused: 'Resume' }[phase] || 'Start';
  start.disabled = busy;
  record.textContent = phase === 'arming' ? 'Opening mic…' : phase === 'saving' ? 'Saving…' :
    recorder && phase === 'countdown' ? 'Cancel take' : recorder ? 'Finish take' : 'Record take';
  record.disabled = busy;
  byId('reset').disabled = locked || (phase === 'ready' && elapsed === 0);
  byId('previous').disabled = locked || index === 0;
  byId('next').disabled = locked || index === playable.length - 1;
  clipPicker.disabled = locked;
  byId('count-in').hidden = phase !== 'countdown';
  const status = {
    ready: elapsed >= selected.duration ? 'Time’s up' : 'Ready',
    arming: 'Opening microphone',
    countdown: 'Get ready',
    running: recorder ? 'Recording' : 'Reading',
    paused: 'Paused',
    saving: 'Saving take'
  }[phase];
  byId('run-status').textContent = status;

  filterButtons.forEach(button => {
    button.disabled = locked;
    button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  });
  clipButtons.forEach((button, clip) => {
    button.disabled = locked;
    button.parentElement.hidden = !playable.includes(clip);
    if (clip === selected) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
  for (const option of clipPicker.options) option.hidden = !playable.some(clip => clip.number === option.value);
  clipPicker.value = selected.number;

  const take = takes.get(selected.number);
  const download = byId('download');
  download.hidden = !take || locked;
  if (take) {
    download.href = take.url;
    download.download = take.filename;
    download.textContent = 'Download ' + take.filename;
  }
}

function paintTime() {
  const remaining = clockText(Math.max(0, Math.ceil(selected.duration - elapsed)));
  if (byId('clock').textContent !== remaining) byId('clock').textContent = remaining;
  progress.value = elapsed;
  const current = selected.cues.findLastIndex(cue => cue.at <= elapsed);
  if (activeCue === current) return;
  activeCue = current;
  paragraphs.forEach((paragraph, index) => {
    if (index === current) paragraph.setAttribute('aria-current', 'true');
    else paragraph.removeAttribute('aria-current');
  });
  const paragraph = paragraphs[current];
  if (current === 0) {
    readingWindow.scrollTo({ top: 0, behavior: 'instant' });
  } else if (paragraph) {
    const pane = readingWindow.getBoundingClientRect();
    const rect = paragraph.getBoundingClientRect();
    if (rect.bottom > pane.bottom - 20 || rect.top < pane.top) {
      readingWindow.scrollTo({
        top: readingWindow.scrollTop + rect.top - pane.top - Math.min(24, pane.height * .1),
        behavior: reducedMotion.matches ? 'instant' : 'smooth'
      });
    }
  }
}

function syncHash() {
  history.replaceState(null, '', '#' + selected.number);
}

function loadClip(clip) {
  clearTimeout(tick);
  phase = 'ready';
  elapsed = 0;
  activeCue = -1;
  selected = clip;
  const take = takes.get(clip.number);
  setMessage(take ? 'This take is ready to download.' : '');
  byId('clip-title').textContent = clip.number + ' · ' + clip.title;
  byId('clip-meta').textContent = clip.speaker + ' · ' + clip.duration + ' seconds · ' + clip.start + '–' + clip.end + ' in the video';
  progress.max = clip.duration;
  paragraphs = clip.cues.map(cue => {
    const paragraph = document.createElement('p');
    paragraph.textContent = cue.text;
    return paragraph;
  });
  byId('script').replaceChildren(...paragraphs);
  syncHash();
  paintTime();
  renderControls();
}

function closeMicrophone() {
  microphone?.getTracks().forEach(track => track.stop());
  microphone = undefined;
}

function endRun() {
  clearTimeout(tick);
  if (recorder && recorder.state !== 'inactive') {
    phase = 'saving';
    renderControls();
    recorder.stop();
    return;
  }
  recorder = undefined;
  closeMicrophone();
  phase = 'ready';
  renderControls();
}

function schedule() {
  const now = performance.now();
  if (phase === 'countdown') {
    const remaining = countdownEnd - now;
    if (remaining > 0) {
      byId('count-number').textContent = Math.ceil(remaining / 1000);
    } else {
      if (recorder) {
        try {
          recorder.start();
        } catch {
          endRun();
          setMessage('The microphone could not start. Try again or record separately.');
          return;
        }
      }
      phase = 'running';
      startedAt = now;
      renderControls();
    }
  } else if (phase === 'running') {
    elapsed = Math.min(selected.duration, (now - startedAt) / 1000);
    paintTime();
    if (elapsed >= selected.duration) {
      endRun();
      return;
    }
  } else {
    return;
  }
  tick = setTimeout(schedule, 40);
}

function countIn() {
  elapsed = 0;
  activeCue = -1;
  paintTime();
  phase = 'countdown';
  countdownEnd = performance.now() + 3000;
  byId('count-number').textContent = '3';
  setMessage('');
  renderControls();
  schedule();
}

function toggleStart() {
  if (phase === 'ready') countIn();
  else if (phase === 'countdown') endRun();
  else if (phase === 'running') {
    clearTimeout(tick);
    elapsed = Math.min(selected.duration, (performance.now() - startedAt) / 1000);
    if (recorder?.state === 'recording') recorder.pause();
    phase = 'paused';
    paintTime();
    renderControls();
  } else if (phase === 'paused') {
    if (recorder?.state === 'paused') recorder.resume();
    startedAt = performance.now() - elapsed * 1000;
    phase = 'running';
    renderControls();
    schedule();
  }
}

async function recordTake() {
  if (recorder) {
    endRun();
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    setMessage('Open this link in a browser that supports microphone recording, or record separately.');
    return;
  }
  clearTimeout(tick);
  phase = 'arming';
  setMessage('Allow microphone access to start the countdown.');
  renderControls();
  try {
    microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
    const currentClip = selected;
    const audio = new MediaRecorder(microphone);
    recorder = audio;
    const parts = [];
    audio.ondataavailable = event => {
      if (event.data.size) parts.push(event.data);
    };
    audio.onstop = () => {
      if (audio !== recorder) return;
      clearTimeout(tick);
      closeMicrophone();
      recorder = undefined;
      phase = 'ready';
      if (parts.length) {
        const type = audio.mimeType || parts[0].type;
        const extension = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
        const oldTake = takes.get(currentClip.number);
        if (oldTake) URL.revokeObjectURL(oldTake.url);
        const url = URL.createObjectURL(new Blob(parts, { type }));
        const filename = currentClip.number + '.' + extension;
        takes.set(currentClip.number, { url, filename });
        clipButtons.get(currentClip).querySelector('.clip-owner').textContent = currentClip.speaker + ' · Take ready';
        setMessage('Take ready. Download it before closing this tab.');
      } else {
        setMessage('No audio was saved. Try another take.');
      }
      renderControls();
    };
    audio.onerror = () => {
      if (audio !== recorder) return;
      recorder = undefined;
      endRun();
      setMessage('The microphone stopped. Try again or record separately.');
    };
    countIn();
  } catch (error) {
    closeMicrophone();
    phase = 'ready';
    renderControls();
    setMessage(error.name === 'NotAllowedError'
      ? 'Microphone permission was blocked. Allow it in your browser, or record separately.'
      : 'The browser could not open a microphone. Check your input or record separately.');
  }
}

function moveClip(direction) {
  const available = visibleClips();
  const next = available[available.indexOf(selected) + direction];
  if (next && !recordingLocked()) loadClip(next);
}

for (const clip of clips) {
  const item = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  for (const [className, label] of [
    ['clip-number', clip.number], ['clip-name', clip.title],
    ['clip-duration', clip.duration + 's'], ['clip-owner', clip.speaker]
  ]) {
    const span = document.createElement('span');
    span.className = className;
    span.textContent = label;
    button.append(span);
  }
  button.addEventListener('click', () => loadClip(clip));
  item.append(button);
  byId('clips').append(item);
  clipPicker.add(new Option(clip.number + ' · ' + clip.title, clip.number));
  clipButtons.set(clip, button);
}
clipPicker.addEventListener('change', () => loadClip(clips.find(clip => clip.number === clipPicker.value)));

function selectFilter(speaker) {
  filter = speaker;
  const visible = visibleClips();
  const total = visible.reduce((sum, clip) => sum + clip.duration, 0);
  byId('clip-total').textContent = visible.length + ' clips · ' + clockText(total);
  if (visible.includes(selected)) renderControls();
  else loadClip(visible[0]);
}

for (const button of filterButtons) {
  button.addEventListener('click', () => selectFilter(button.dataset.filter));
}

start.addEventListener('click', toggleStart);
record.addEventListener('click', recordTake);
byId('reset').addEventListener('click', () => loadClip(selected));
byId('previous').addEventListener('click', () => moveClip(-1));
byId('next').addEventListener('click', () => moveClip(1));

function resizeText(delta) {
  readingSize = Math.min(4.25, Math.max(1.75, readingSize + delta));
  document.documentElement.style.setProperty('--reading-size', readingSize + 'rem');
  byId('smaller').disabled = readingSize === 1.75;
  byId('larger').disabled = readingSize === 4.25;
}
byId('smaller').addEventListener('click', () => resizeText(-.3));
byId('larger').addEventListener('click', () => resizeText(.3));

function toggleFocus() {
  const active = document.body.classList.toggle('focus-mode');
  byId('focus').setAttribute('aria-pressed', String(active));
  byId('focus').textContent = active ? 'Exit focus' : 'Focus';
}
byId('focus').addEventListener('click', toggleFocus);
byId('share').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    setMessage('Link copied for clip ' + selected.number + '.');
  } catch {
    setMessage('Copy the address bar to share clip ' + selected.number + '.');
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.body.classList.contains('focus-mode')) {
    toggleFocus();
    return;
  }
  if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('button,a,input,select,textarea,[contenteditable]')) return;
  if (event.code === 'Space') {
    event.preventDefault();
    toggleStart();
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    moveClip(event.key === 'ArrowLeft' ? -1 : 1);
  }
});

function readLink() {
  if (recordingLocked()) {
    syncHash();
    return;
  }
  const match = clips.find(clip => '#' + clip.number === location.hash) || clips[0];
  if (!visibleClips().includes(match)) selectFilter('All');
  loadClip(match);
}
window.addEventListener('hashchange', readLink);
readLink();
