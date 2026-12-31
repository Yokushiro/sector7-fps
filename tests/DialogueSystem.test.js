const test = require('node:test');
const assert = require('node:assert/strict');
const S7DialogueSystem = require('../src/campaign/DialogueSystem');

function createElement() {
  return { hidden: true, textContent: '', listeners: {}, addEventListener(name, callback) { this.listeners[name] = callback; } };
}

test('dialogue displays each line in order and completes once', () => {
  const root = createElement();
  const speaker = createElement();
  const text = createElement();
  const prompt = createElement();
  const dialogue = new S7DialogueSystem({ rootElement: root, speakerElement: speaker, textElement: text, promptElement: prompt });
  let completed = 0;
  assert.equal(dialogue.start([
    { speaker: 'ЛЕВ', text: 'Первое сообщение' },
    { speaker: 'СИСТЕМА', text: 'Второе сообщение' }
  ], () => completed++), true);
  assert.equal(root.hidden, false);
  assert.equal(speaker.textContent, 'ЛЕВ');
  assert.equal(text.textContent, 'Первое сообщение');
  assert.equal(prompt.textContent, 'ENTER / E — ПРОДОЛЖИТЬ');
  dialogue.advance();
  assert.equal(speaker.textContent, 'СИСТЕМА');
  assert.equal(text.textContent, 'Второе сообщение');
  assert.equal(prompt.textContent, 'ENTER / E — НАЧАТЬ');
  dialogue.advance();
  assert.equal(root.hidden, true);
  assert.equal(dialogue.isActive(), false);
  assert.equal(completed, 1);
  assert.equal(dialogue.advance(), false);
  assert.equal(completed, 1);
});

test('empty dialogue immediately invokes completion safely', () => {
  const dialogue = new S7DialogueSystem({
    rootElement: createElement(),
    speakerElement: createElement(),
    textElement: createElement(),
    promptElement: createElement()
  });
  let completed = 0;
  assert.equal(dialogue.start([], () => completed++), false);
  assert.equal(completed, 1);
  assert.equal(dialogue.isActive(), false);
});


test('radio dialogue advances automatically without requiring player input', () => {
  const root = createElement();
  root.classList = { values: new Set(), toggle(name, enabled) { if (enabled) this.values.add(name); else this.values.delete(name); }, remove(name) { this.values.delete(name); } };
  const speaker = createElement();
  const text = createElement();
  const prompt = createElement();
  const dialogue = new S7DialogueSystem({ rootElement: root, speakerElement: speaker, textElement: text, promptElement: prompt });
  let completed = 0;
  dialogue.startRadio([
    { speaker: 'ЛЕВ', text: 'Продолжай движение. Впереди шлюз лаборатории.' },
    { speaker: 'АРХИВ / 07', text: 'Внимание. Следующий сектор переведён в режим изоляции.' }
  ], () => completed++);
  assert.equal(root.hidden, false);
  assert.equal(root.classList.values.has('radio'), true);
  assert.equal(dialogue.mode, 'radio');
  dialogue.update(10);
  assert.equal(speaker.textContent, 'АРХИВ / 07');
  assert.equal(completed, 0);
  dialogue.update(10);
  assert.equal(root.hidden, true);
  assert.equal(root.classList.values.has('radio'), false);
  assert.equal(completed, 1);
});


test('Russian character voice synthesis uses distinct profiles and stops on dialogue advance', () => {
  const originalSynthesis = global.speechSynthesis;
  const originalUtterance = global.SpeechSynthesisUtterance;
  const spoken = [];
  let cancellations = 0;
  const russianVoice = { name: 'Microsoft Irina', lang: 'ru-RU' };
  const maleRussianVoice = { name: 'Microsoft Pavel', lang: 'ru-RU' };
  global.speechSynthesis = {
      speaking: false,
      getVoices: () => [russianVoice, maleRussianVoice],
      speak: utterance => spoken.push(utterance),
      cancel: () => { cancellations++; }
    };
  global.SpeechSynthesisUtterance = class {
      constructor(text) { this.text = text; }
    };
  try {
    const dialogue = new S7DialogueSystem({
      rootElement: createElement(),
      speakerElement: createElement(),
      textElement: createElement(),
      promptElement: createElement()
    });
    dialogue.start([
      { speaker: 'ЛЕВ', text: 'Проверь канал связи.' },
      { speaker: 'ЯДРО', text: 'Канал связи нестабилен.' }
    ]);
    assert.equal(spoken.length, 1);
    assert.equal(spoken[0].voice, maleRussianVoice, 'Lev must use an available male Russian voice');
    assert.equal(spoken[0].lang, 'ru-RU');
    assert.ok(spoken[0].pitch < .8, 'Lev must use a lower masculine pitch profile');
    dialogue.advance();
    assert.equal(spoken.length, 2);
    assert.equal(spoken[1].voice, russianVoice, 'the antagonist AI must use a feminine Russian voice');
    assert.ok(spoken[1].pitch > 1, 'the antagonist AI should have a higher feminine pitch profile');
    assert.ok(cancellations >= 1, 'advancing must cancel the previous spoken line');
    dialogue.setVoiceEnabled(false);
    assert.equal(dialogue.voiceEnabled, false);
    dialogue.finish();
  } finally {
    global.speechSynthesis = originalSynthesis;
    global.SpeechSynthesisUtterance = originalUtterance;
  }
});

test('voice synthesis stays silent when no Russian system voice is installed', () => {
  const originalSynthesis = global.speechSynthesis;
  const originalUtterance = global.SpeechSynthesisUtterance;
  let spoken = 0;
  global.speechSynthesis = { getVoices: () => [{ name: 'English Voice', lang: 'en-US' }], speak: () => spoken++, cancel() {} };
  global.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  try {
    const dialogue = new S7DialogueSystem({
      rootElement: createElement(),
      speakerElement: createElement(),
      textElement: createElement(),
      promptElement: createElement()
    });
    dialogue.start([{ speaker: 'ЛЕВ', text: 'Русская реплика.' }]);
    assert.equal(spoken, 0);
    assert.equal(dialogue.textElement.textContent, 'Русская реплика.');
    dialogue.finish();
  } finally {
    global.speechSynthesis = originalSynthesis;
    global.SpeechSynthesisUtterance = originalUtterance;
  }
});


test('long radio lines are not cut off by the old twelve-second ceiling', () => {
  const dialogue = new S7DialogueSystem({
    rootElement: createElement(),
    speakerElement: createElement(),
    textElement: createElement(),
    promptElement: createElement()
  });
  const line = { speaker: 'ЛЕВ', text: 'Аварийный канал нестабилен. '.repeat(9) };
  assert.ok(dialogue.lineDuration(line) > 12);
  assert.ok(dialogue.lineDuration(line) <= 26);
});


test('antagonist AI selects a feminine Russian voice without confusing female and male labels', () => {
  const originalSynthesis = global.speechSynthesis;
  const originalUtterance = global.SpeechSynthesisUtterance;
  const spoken = [];
  const female = { name: 'Russian Female Voice', lang: 'ru-RU' };
  const male = { name: 'Microsoft Pavel', lang: 'ru-RU' };
  global.speechSynthesis = {
    speaking: false,
    getVoices: () => [female, male],
    speak: utterance => spoken.push(utterance),
    cancel() {}
  };
  global.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  try {
    const dialogue = new S7DialogueSystem({
      rootElement: createElement(),
      speakerElement: createElement(),
      textElement: createElement(),
      promptElement: createElement()
    });
    dialogue.start([{ speaker: 'ЯДРО', text: 'Добро пожаловать обратно. Хотя, разумеется, вас никто не приглашал.' }]);
    assert.equal(spoken[0].voice, female);
    assert.ok(spoken[0].pitch > 1);
    dialogue.finish();
  } finally {
    global.speechSynthesis = originalSynthesis;
    global.SpeechSynthesisUtterance = originalUtterance;
  }
});

test('replacing active dialogue with empty radio cancels the old callback and hides the UI',()=>{
 const root=createElement(),system=new S7DialogueSystem({rootElement:root,speakerElement:createElement(),textElement:createElement(),promptElement:createElement()});
 let oldCalls=0,newCalls=0;
 system.start([{text:'old'}],()=>oldCalls++);
 assert.equal(system.startRadio([],()=>newCalls++),false);
 assert.equal(root.hidden,true);assert.equal(system.isActive(),false);
 assert.equal(oldCalls,0);assert.equal(newCalls,1);
});
