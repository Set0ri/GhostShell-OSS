'use strict';
const speech = document.querySelector('output');
const avatar = document.querySelector('img');
const recall = document.querySelector('button');
recall.innerHTML = window.HudIcons.renderHudIcon('recall', 18);
recall.onclick = () => window.close();
let hide;
window.renderShell = async ({url, text, reset}) => {
  if (url) {
    const image = new Image();
    image.src = url;
    await image.decode();
    avatar.src = url;
    await avatar.decode();
  }
  if (reset || text) {
    clearTimeout(hide);
    speech.textContent = text || '';
    if (text) hide = setTimeout(() => {speech.textContent = '';}, 8000);
  }
};
