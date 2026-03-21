import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { initEditor } from '../editor.js';

describe('initEditor', () => {
  let originalWindow;

  beforeEach(() => {
    originalWindow = globalThis.window;
  });

  afterEach(() => {
    globalThis.window = originalWindow;
  });

  test('initialContent イベント受信時にエディタの値がセットされる', () => {
    // Given
    const windowListeners = {};
    globalThis.window = {
      addEventListener: (type, fn) => { windowListeners[type] = fn; },
    };
    const mockEditor = { value: '', addEventListener: () => {} };

    // When
    initEditor(mockEditor, () => {});
    windowListeners['initialContent']({ detail: '# Hello' });

    // Then
    assert.equal(mockEditor.value, '# Hello');
  });

  test('initialContent イベント受信時にコールバックが呼ばれる', () => {
    // Given
    const windowListeners = {};
    globalThis.window = {
      addEventListener: (type, fn) => { windowListeners[type] = fn; },
    };
    const mockEditor = { value: '', addEventListener: () => {} };
    const changes = [];

    // When
    initEditor(mockEditor, (text) => changes.push(text));
    windowListeners['initialContent']({ detail: '# Hello' });

    // Then
    assert.equal(changes[0], '# Hello');
  });

  test('input イベント発生時にコールバックを呼ぶ', () => {
    // Given
    const inputListeners = {};
    const mockEditor = {
      value: '## World',
      addEventListener: (type, fn) => { inputListeners[type] = fn; },
    };
    globalThis.window = { addEventListener: () => {} };
    const changes = [];

    // When
    initEditor(mockEditor, (text) => changes.push(text));
    inputListeners['input']();

    // Then
    assert.equal(changes[0], '## World');
  });
});
