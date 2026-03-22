import './bridge.js';
import { initEditor } from './editor.js';
import { updatePreview } from './preview.js';

const editorEl = document.getElementById('editor');
const previewEl = document.getElementById('preview');
const toastContainer = document.getElementById('toast-container');

initEditor(editorEl, (text) => updatePreview(previewEl, text));

// 保存フィードバック UI: トースト通知 + タイトルバー更新 (Issue #7)
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast${type === 'error' ? ' toast-error' : ''}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);
  setTimeout(() => {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }, 3000);
}

window.addEventListener('saveResponse', (e) => {
  const { success, message } = e.detail;
  if (success) {
    showToast('保存しました');
    document.title = 'MoonScribe \u2014 保存済み';
  } else {
    showToast(`保存失敗: ${message}`, 'error');
  }
});
