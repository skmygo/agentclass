// <ac-legacy>：舊課原樣保留的 HTML。沒有自己的行為（互動由單元的 legacy.js 驅動），只標記為已就緒。
import { AcPassive, define } from '../lib/index.js';
import './style.css';

define('ac-legacy', AcPassive);
