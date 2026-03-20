import { setInitialContent } from './bridge.js';

function updatePreview(text) {
  const preview = document.getElementById('preview');
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  preview.innerHTML = '<pre>' + escaped + '</pre>';
}

// Expose bridge function to native layer via window
window.setInitialContent = function(content) {
  setInitialContent(content);
  updatePreview(content);
};

document.getElementById('editor').addEventListener('input', function() {
  updatePreview(this.value);
});
