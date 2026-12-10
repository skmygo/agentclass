// <ac-compare>：版面由 CSS 完成；JS 只標記就緒與無障礙分組。
import { AcElement, AcPassive, define } from '../lib/index.js';
import './style.css';

class AcCompare extends AcElement {
  setup() {
    this.setAttribute('role', 'group');
    if (!this.hasAttribute('aria-label')) this.setAttribute('aria-label', '對照');
    const panes = this.querySelectorAll(':scope > ac-pane');
    this.style.setProperty('--panes', String(Math.max(panes.length, 1)));
  }
}
define('ac-compare', AcCompare);
define('ac-pane', AcPassive);
