import './bridge.js';
import { initEditor } from './editor.js';
import { updatePreview } from './preview.js';

const editorEl = document.getElementById('editor');
const previewEl = document.getElementById('preview');

initEditor(editorEl, (text) => updatePreview(previewEl, text));
