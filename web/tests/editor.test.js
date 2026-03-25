import { test, describe, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { initEditor, calcScrollRatio, initScrollSync } from '../editor.js';

describe('initEditor', () => {
  let originalWindow;
  let originalDocument;

  beforeEach(() => {
    originalWindow = globalThis.window;
    originalDocument = globalThis.document;
    // initEditor 内の document.addEventListener('keydown', ...) のスタブ
    globalThis.document = { addEventListener: () => {} };
  });

  afterEach(() => {
    globalThis.window = originalWindow;
    globalThis.document = originalDocument;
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

  test('input イベント発生時にデバウンス後にコールバックを呼ぶ', async () => {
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

    // Then: デバウンス（150ms）待機後にコールバックが呼ばれる
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.equal(changes[0], '## World');
  });

  test('initialContent イベントはデバウンスなしで即時反映される', () => {
    // Given
    const windowListeners = {};
    globalThis.window = {
      addEventListener: (type, fn) => { windowListeners[type] = fn; },
    };
    const mockEditor = { value: '', addEventListener: () => {} };
    const changes = [];

    // When: initialContent は即時コールバックが呼ばれる
    initEditor(mockEditor, (text) => changes.push(text));
    windowListeners['initialContent']({ detail: '# Initial' });

    // Then: setTimeout なしで即座に呼ばれること
    assert.equal(changes.length, 1);
    assert.equal(changes[0], '# Initial');
  });

  // Issue #7: Cmd+S 保存テスト
  test('Cmd+S で window.__bridge__.save がエディタの内容で呼ばれる', () => {
    // Given
    const docListeners = {};
    globalThis.document = {
      addEventListener: (type, fn) => { docListeners[type] = fn; },
    };
    let savedContent = null;
    globalThis.window = {
      addEventListener: (type, fn) => {},
      __bridge__: { save: (text) => { savedContent = text; } },
    };
    const mockEditor = { value: '# Test Content', addEventListener: () => {} };

    // When
    initEditor(mockEditor, () => {});
    docListeners['keydown']({ metaKey: true, key: 's', preventDefault: () => {} });

    // Then
    assert.equal(savedContent, '# Test Content');
  });

  // Issue #7 P0-1: 引数なし起動（window.__bridge__ 未定義）でも Cmd+S でクラッシュしない
  test('window.__bridge__ が undefined のとき Cmd+S でクラッシュしない', () => {
    // Given: __bridge__ が存在しない（引数なし起動のシミュレーション）
    const docListeners = {};
    globalThis.document = {
      addEventListener: (type, fn) => { docListeners[type] = fn; },
    };
    globalThis.window = { addEventListener: () => {} }; // __bridge__ なし
    const mockEditor = { value: '# Content', addEventListener: () => {} };

    // When
    initEditor(mockEditor, () => {});

    // Then: TypeError がスローされないこと
    assert.doesNotThrow(() => {
      docListeners['keydown']({ metaKey: true, key: 's', preventDefault: () => {} });
    });
  });

  test('window.__bridge__.save が関数でないとき Cmd+S でクラッシュしない', () => {
    // Given: __bridge__ はあるが save が関数でない
    const docListeners = {};
    globalThis.document = {
      addEventListener: (type, fn) => { docListeners[type] = fn; },
    };
    globalThis.window = {
      addEventListener: () => {},
      __bridge__: { save: 'not a function' },
    };
    const mockEditor = { value: '# Content', addEventListener: () => {} };

    // When
    initEditor(mockEditor, () => {});

    // Then
    assert.doesNotThrow(() => {
      docListeners['keydown']({ metaKey: true, key: 's', preventDefault: () => {} });
    });
  });

  test('Cmd+S 以外のキーでは save が呼ばれない', () => {
    // Given
    const docListeners = {};
    globalThis.document = {
      addEventListener: (type, fn) => { docListeners[type] = fn; },
    };
    let saveCalled = false;
    globalThis.window = {
      addEventListener: (type, fn) => {},
      __bridge__: { save: () => { saveCalled = true; } },
    };
    const mockEditor = { value: '# Content', addEventListener: () => {} };

    // When
    initEditor(mockEditor, () => {});
    docListeners['keydown']({ metaKey: true, key: 'z', preventDefault: () => {} }); // Cmd+Z

    // Then
    assert.equal(saveCalled, false);
  });
});

// Issue #61: スクロール同期
describe('calcScrollRatio', () => {
  test('スクロール比率を正しく計算する', () => {
    // Given: scrollTop=50, scrollHeight=200, clientHeight=100 → ratio=0.5
    // When
    const ratio = calcScrollRatio(50, 200, 100);
    // Then
    assert.strictEqual(ratio, 0.5);
  });

  test('scrollTop が最大値のとき ratio=1.0 を返す', () => {
    // Given: scrollTop=100, scrollHeight=200, clientHeight=100 → ratio=1.0
    // When
    const ratio = calcScrollRatio(100, 200, 100);
    // Then
    assert.strictEqual(ratio, 1.0);
  });

  test('ゼロ除算ガード: scrollHeight === clientHeight のとき 0 を返す', () => {
    // Given: スクロール不要（スクロールバーなし）
    // When
    const ratio = calcScrollRatio(0, 100, 100);
    // Then
    assert.strictEqual(ratio, 0);
  });

  test('スクロール高さが 0 の場合にエラーが発生しない', () => {
    // Given: scrollHeight === clientHeight
    // When / Then
    assert.doesNotThrow(() => calcScrollRatio(0, 100, 100));
  });
});

describe('initScrollSync', () => {
  let savedRaf;
  beforeEach(() => {
    // Node.js には requestAnimationFrame がないため同期スタブで代替する
    savedRaf = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
  });
  afterEach(() => {
    if (savedRaf === undefined) {
      delete globalThis.requestAnimationFrame;
    } else {
      globalThis.requestAnimationFrame = savedRaf;
    }
  });

  test('エディタをスクロールするとプレビューが追従する（エディタ→プレビュー方向）', () => {
    // Given
    const editorListeners = {};
    const previewListeners = {};
    const mockEditor = {
      scrollTop: 50,
      scrollHeight: 200,
      clientHeight: 100,
      addEventListener: (type, fn) => { editorListeners[type] = fn; },
    };
    const mockPreview = {
      scrollTop: 0,
      scrollHeight: 400,
      clientHeight: 200,
      addEventListener: (type, fn) => { previewListeners[type] = fn; },
    };

    // When
    initScrollSync(mockEditor, mockPreview);
    editorListeners['scroll']();

    // Then: ratio=0.5, previewScrollTop = 0.5 * (400-200) = 100
    assert.strictEqual(mockPreview.scrollTop, 100);
  });

  test('プレビューをスクロールするとエディタが追従する（プレビュー→エディタ方向）', () => {
    // Given
    const editorListeners = {};
    const previewListeners = {};
    const mockEditor = {
      scrollTop: 0,
      scrollHeight: 200,
      clientHeight: 100,
      addEventListener: (type, fn) => { editorListeners[type] = fn; },
    };
    const mockPreview = {
      scrollTop: 100,
      scrollHeight: 400,
      clientHeight: 200,
      addEventListener: (type, fn) => { previewListeners[type] = fn; },
    };

    // When
    initScrollSync(mockEditor, mockPreview);
    previewListeners['scroll']();

    // Then: previewRatio=0.5, editorScrollTop = 0.5 * (200-100) = 50
    assert.strictEqual(mockEditor.scrollTop, 50);
  });

  test('isSyncing フラグにより無限ループが発生しない', () => {
    // Given
    const editorListeners = {};
    const previewListeners = {};
    const mockEditor = {
      scrollTop: 50,
      scrollHeight: 200,
      clientHeight: 100,
      addEventListener: (type, fn) => { editorListeners[type] = fn; },
    };
    const mockPreview = {
      scrollTop: 0,
      scrollHeight: 400,
      clientHeight: 200,
      addEventListener: (type, fn) => { previewListeners[type] = fn; },
    };

    // When: エディタスクロール発火（isSyncing=true になる）
    initScrollSync(mockEditor, mockPreview);
    editorListeners['scroll'](); // mockPreview.scrollTop=100 に更新

    // isSyncing=true の間にプレビューのスクロールイベントを手動発火
    const editorScrollTopBefore = mockEditor.scrollTop; // 50 のまま
    if (previewListeners['scroll']) previewListeners['scroll']();

    // Then: isSyncing=true のためエディタScrollTopは変わっていない
    assert.strictEqual(mockEditor.scrollTop, editorScrollTopBefore);
  });

  test('スクロール不要なコンテンツ（短いドキュメント）でエラーが発生しない', () => {
    // Given: scrollHeight === clientHeight（スクロールバーなし）
    const editorListeners = {};
    const mockEditor = {
      scrollTop: 0,
      scrollHeight: 100,
      clientHeight: 100,
      addEventListener: (type, fn) => { editorListeners[type] = fn; },
    };
    const mockPreview = {
      scrollTop: 0,
      scrollHeight: 100,
      clientHeight: 100,
      addEventListener: () => {},
    };

    // When / Then
    initScrollSync(mockEditor, mockPreview);
    assert.doesNotThrow(() => editorListeners['scroll']());
  });
});
