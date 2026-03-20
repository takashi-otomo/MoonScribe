import { setInitialContent } from './bridge.js';

function updatePreview(text) {
  const preview = document.getElementById('preview');
  const pre = document.createElement('pre');
  pre.textContent = text;
  preview.replaceChildren(pre);
}

// Expose bridge function to native layer via window
window.setInitialContent = function(content) {
  setInitialContent(content);
  updatePreview(content);
};

document.getElementById('editor').addEventListener('input', function() {
  updatePreview(this.value);
});
