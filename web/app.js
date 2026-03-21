import './bridge.js'; // side-effect: sets up window.__bridge__

function updatePreview(text) {
  const preview = document.getElementById('preview');
  const pre = document.createElement('pre');
  pre.textContent = text;
  preview.replaceChildren(pre);
}

window.addEventListener('initialContent', function(e) {
  const editor = document.getElementById('editor');
  editor.value = e.detail;
  updatePreview(e.detail);
});

document.getElementById('editor').addEventListener('input', function() {
  updatePreview(this.value);
});
