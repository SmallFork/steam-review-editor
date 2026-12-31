// ==UserScript==
// @name         Steam 评测编辑器
// @namespace    http://tampermonkey.net/
// @version      1.0.1
// @description  为 Steam 评测输入框添加 BBCode 格式工具栏：加粗、斜体、下划线、删除线、标题、列表、引用、剧透、代码、链接、表格、分隔线一键插入，支持实时预览与字数统计；商店页评测控制区（可见性/语言/推荐/提交按钮）自动上移至编辑器旁。标签清单与官方「格式帮助」完全一致。
// @author       SmallFork
// @match        https://store.steampowered.com/*
// @match        https://steamcommunity.com/*
// @grant        none
// @noframes
// @license      MIT
// @tag          Steam
// @homepageURL  https://steamkit.cn/
// @icon         data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs><radialGradient id='a' cx='50%25' cy='42%25' r='75%25'><stop offset='0' stop-color='%232a475e'/><stop offset='1' stop-color='%230f1620'/></radialGradient><linearGradient id='b' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='%2366c0f4'/><stop offset='1' stop-color='%232a6f9e'/></linearGradient><linearGradient id='c' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='%23f4f8fb'/><stop offset='1' stop-color='%23d8e4ec'/></linearGradient><linearGradient id='d' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='%238fd455'/><stop offset='1' stop-color='%2358851b'/></linearGradient></defs><circle cx='50' cy='50' r='48.5' fill='url(%23a)' stroke='url(%23b)' stroke-width='3'/><rect x='21.5' y='24.5' width='46' height='56' rx='6' fill='%23101820' opacity='.35'/><rect x='20' y='22' width='46' height='56' rx='6' fill='url(%23c)'/><text x='26' y='41' font-size='14' font-weight='bold' fill='%233d6c8f' font-family='Consolas,monospace'>[</text><text x='56' y='41' font-size='14' font-weight='bold' fill='%233d6c8f' font-family='Consolas,monospace'>]</text><text x='43' y='41' font-size='16' font-weight='bold' text-anchor='middle' fill='%23171a21' font-family='Georgia'>B</text><rect x='26' y='50' width='30' height='3.5' rx='1.75' fill='%2322303c' opacity='.9'/><rect x='26' y='59' width='34' height='3.5' rx='1.75' fill='%2322303c' opacity='.5'/><path d='M26 60.75 H60' stroke='%23c23b3b' stroke-width='1.8'/><path d='M29.5 66 L53 66 L50.5 69.5 L27 69.5 Z' fill='%2322303c' opacity='.5'/><g transform='rotate(45 68 68)'><rect x='65.5' y='40' width='9' height='7' rx='2' fill='%2366c0f4'/><rect x='65.5' y='47' width='9' height='3.5' fill='%239fb2c0'/><rect x='65.5' y='50.5' width='9' height='23' fill='url(%23d)'/><path d='M65.5 73.5 L74.5 73.5 L70 82 Z' fill='%23e9d9ab'/><path d='M68.6 79.3 L70 82.5 L71.4 79.3 Z' fill='%2330393f'/></g></svg>
// ==/UserScript==

(function() {
    'use strict';

    // ==================== 配置 ====================
    const CFG = {
        OBS_DEBOUNCE: 300,        // DOM 监听去抖（毫秒）
        MAX_LEN: 8000             // Steam 评测长度上限（仅用于字数提示）
    };

    // ==================== 工具栏按钮定义（与官方格式帮助页一致） ====================
    // wrap: 用标签包裹选中文本；prompt: 插入前询问输入
    const BUTTONS = [
        { sep: true },
        { label: 'H1', title: '一级标题', open: '[h1]', close: '[/h1]', ph: '标题文本' },
        { label: 'H2', title: '二级标题', open: '[h2]', close: '[/h2]', ph: '标题文本' },
        { label: 'H3', title: '三级标题', open: '[h3]', close: '[/h3]', ph: '标题文本' },
        { sep: true },
        { label: 'B', title: '加粗', open: '[b]', close: '[/b]', ph: '粗体文本', bold: true },
        { label: 'I', title: '斜体', open: '[i]', close: '[/i]', ph: '斜体文本', italic: true },
        { label: 'U', title: '下划线', open: '[u]', close: '[/u]', ph: '下划线文本', underline: true },
        { label: 'S', title: '删除线', open: '[strike]', close: '[/strike]', ph: '带删除线文本', strike: true },
        { sep: true },
        { label: '列表', title: '无序列表', block: '[list]\n[*]项目\n[*]项目\n[*]项目\n[/list]' },
        { label: '序表', title: '有序列表', block: '[olist]\n[*]项目一\n[*]项目二\n[*]项目三\n[/olist]' },
        { sep: true },
        { label: '引用', title: '引用（可填作者）', prompt: 'quote', ph: '引用文本' },
        { label: '剧透', title: '防剧透折叠', open: '[spoiler]', close: '[/spoiler]', ph: '防剧透文本' },
        { label: '代码', title: '等宽字体并保留空格', open: '[code]', close: '[/code]', ph: '代码或文本' },
        { label: '链接', title: '插入超链接', prompt: 'url', ph: '链接文字' },
        { sep: true },
        { label: '表格', title: '插入自定义表格（最多 9x9）', table: true },
        { label: '分隔线', title: '水平分隔线', block: '[hr]' },
        { sep: true },
        { label: 'Ytb', title: '粘贴 YouTube 链接自动生成视频组件', prompt: 'youtube' },
        { label: '商店', title: '粘贴 Steam 商店链接自动生成游戏组件', prompt: 'store' },
        { sep: true },
        { label: '👁 预览', title: '切换实时预览', preview: true },
        { label: 'MD转Steam', title: '粘贴 Markdown 文本，转换为 Steam BBCode 并插入', prompt: 'md2bb' }
    ];

    // ==================== 核心插入逻辑 ====================

    // 用 BBCode 标签包裹选中文本；无选中文本时插入占位文本
    function wrapSelection(ta, open, close, placeholder) {
        const start = ta.selectionStart ?? ta.value.length;
        const end = ta.selectionEnd ?? start;
        const selected = ta.value.slice(start, end) || placeholder;
        ta.setRangeText(open + selected + close, start, end, 'end');
        afterInsert(ta);
    }

    // 在光标处插入整块模板
    function insertBlock(ta, block) {
        const start = ta.selectionStart ?? ta.value.length;
        const end = ta.selectionEnd ?? start;
        ta.setRangeText(block, start, end, 'end');
        afterInsert(ta);
    }

    function afterInsert(ta) {
        ta.focus();
        // 触发 input 事件，让 Steam 自己的字数统计等逻辑同步
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        updateCounter(ta);
    }

    // 需要 prompt 的按钮
    function handlePrompt(ta, type) {
        if (type === 'url') {
            openLinkDialog(ta);
        } else if (type === 'quote') {
            openPromptDialog(ta, '被引用者昵称（留空为普通引用）', v => {
                const a = v.trim();
                wrapSelection(ta, a ? '[quote=' + a + ']' : '[quote]', '[/quote]', '引用文本');
            });
        } else if (type === 'youtube') {
            openPromptDialog(ta, '粘贴 YouTube 视频链接', v => {
                if (v.trim()) insertBlock(ta, v.trim());
            });
        } else if (type === 'store') {
            openPromptDialog(ta, '粘贴 Steam 商店/创意工坊链接', v => {
                if (v.trim()) insertBlock(ta, v.trim());
            });
        } else if (type === 'md2bb') {
            openMdDialog(ta);
        }
    }

    // ==================== 以下功能迁移自 Steam-Text-Editing-Enhancer（MIT） ====================

    // ---------- 链接对话框（样式化弹窗替代 window.prompt） ----------
    function normUrl(u) {
        if (/^(javascript|data|vbscript):/i.test(u)) return null; // 危险协议拦截
        if (/^(https?:\/\/|steam:\/\/|\/\/)/i.test(u)) return u;
        return 'http://' + u; // 裸域名自动补协议
    }

    function openLinkDialog(ta) {
        const selText = ta.value.slice(ta.selectionStart, ta.selectionEnd);
        const mask = document.createElement('div');
        mask.className = 'sre-dlg-mask';
        mask.innerHTML = '<div class="sre-dlg">' +
            '<div class="sre-dlg-field"><div class="sre-dlg-label">链接地址</div>' +
            '<input type="text" class="sre-dlg-input" spellcheck="false"></div>' +
            '<div class="sre-dlg-err">仅支持 http/https/steam 链接</div>' +
            '<div class="sre-dlg-field"><div class="sre-dlg-label">链接文字（可留空，默认使用选中文本）</div>' +
            '<input type="text" class="sre-dlg-input" spellcheck="false"></div>' +
            '<div class="sre-dlg-btns"><a href="javascript:void(0)" class="sre-dlg-btn sre-dlg-cancel"><span>取消</span></a>' +
            '<a href="javascript:void(0)" class="sre-dlg-btn sre-dlg-ok"><span>确定</span></a></div></div>';
        document.body.appendChild(mask);
        const inputs = mask.querySelectorAll('.sre-dlg-input');
        const urlIn = inputs[0], textIn = inputs[1];
        const err = mask.querySelector('.sre-dlg-err');
        textIn.value = selText;
        function close() {
            mask.removeEventListener('keydown', onKey, true);
            mask.remove();
            ta.focus();
        }
        function submit() {
            const text = textIn.value.trim();
            const url = urlIn.value.trim();
            const fixed = url ? normUrl(url) : null;
            if (!fixed) { err.classList.add('sre-dlg-err-on'); urlIn.focus(); return; }
            close();
            insertBlock(ta, '[url=' + fixed + ']' + (text || fixed) + '[/url]');
        }
        function onKey(e) {
            if (e.isComposing || e.keyCode === 229) return;
            if (e.key === 'Escape') { e.preventDefault(); close(); }
            else if (e.key === 'Enter') { e.preventDefault(); submit(); }
        }
        mask.addEventListener('keydown', onKey, true);
        mask.querySelectorAll('.sre-dlg-btn').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
        mask.querySelector('.sre-dlg-cancel').addEventListener('click', e => { e.preventDefault(); close(); });
        mask.querySelector('.sre-dlg-ok').addEventListener('click', e => { e.preventDefault(); submit(); });
        mask.addEventListener('mousedown', e => { if (e.target === mask) close(); });
        urlIn.focus();
    }

    // ---------- Markdown → Steam BBCode 转换与对话框 ----------
    // 与预览右栏的 BBCode→Markdown 互为逆操作：支持标题/行内样式/列表/
    // 引用/表格/代码块/分隔线/剧透/链接，行内代码优先保护不被误转

    function mdToBBCode(src) {
        const lines = String(src || '').replace(/\r\n?/g, '\n').split('\n');
        const out = [];
        let i = 0;
        // 行内元素：先保护 `行内代码`，再逐类替换
        const inline = s => {
            let t = String(s);
            const codes = [];
            t = t.replace(/`([^`]+)`/g, (_, c) => { codes.push('[code]' + c + '[/code]'); return '\x00MD' + (codes.length - 1) + '\x00'; });
            t = t
                .replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, (_, txt, u) => '[url=' + u + ']' + (txt || u) + '[/url]') // 图片 → 链接
                .replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, (_, txt, u) => '[url=' + u + ']' + txt + '[/url]')
                .replace(/<((?:https?:\/\/|steam:\/\/)[^>\s]+)>/g, '[url]$1[/url]')
                .replace(/\*\*\*([^*]+)\*\*\*/g, '[b][i]$1[/i][/b]')
                .replace(/\*\*([^*]+)\*\*/g, '[b]$1[/b]')
                .replace(/\*([^*]+)\*/g, '[i]$1[/i]')
                .replace(/___([^_]+)___/g, '[b][i]$1[/i][/b]')
                .replace(/__([^_]+)__/g, '[b]$1[/b]')
                .replace(/(?<![\w\\])_([^_]+)_(?![\w])/g, '[i]$1[/i]')
                .replace(/~~([^~]+)~~/g, '[strike]$1[/strike]')
                .replace(/<u>([\s\S]*?)<\/u>/gi, '[u]$1[/u]')
                .replace(/\|\|([\s\S]*?)\|\|/g, '[spoiler]$1[/spoiler]')
                .replace(/\\([|*_[\]#>~`])/g, '$1'); // Markdown 转义还原
            t = t.replace(/\x00MD(\d+)\x00/g, (_, n) => codes[+n]);
            return t;
        };
        while (i < lines.length) {
            const line = lines[i];
            // 围栏代码块 ``` … ```
            if (/^\s*```/.test(line)) {
                const buf = [];
                i++;
                while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
                i++; // 跳过结束围栏
                out.push('[code]' + buf.join('\n') + '[/code]');
                continue;
            }
            // ATX 标题 # ## ###（4-6 级并入 h3）
            const h = line.match(/^(#{1,6})\s+(.*)$/);
            if (h) {
                const lvl = Math.min(h[1].length, 3);
                out.push('[h' + lvl + ']' + inline(h[2].trim()) + '[/h' + lvl + ']');
                i++;
                continue;
            }
            // 分隔线 --- *** ___
            if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { out.push('[hr]'); i++; continue; }
            // 表格：表头行 + |:---:| 分隔行
            if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
                // 先按「非转义竖线」拆列，再还原 \| 为字面竖线
                const parseRow = r => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
                const header = parseRow(lines[i]);
                i += 2;
                const rows = [header];
                while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(parseRow(lines[i])); i++; }
                let t = '[table]\n[tr]' + header.map(c => '[th]' + inline(c) + '[/th]').join('') + '[/tr]';
                for (let r = 1; r < rows.length; r++) {
                    t += '\n[tr]' + rows[r].map(c => '[td]' + inline(c) + '[/td]').join('') + '[/tr]';
                }
                out.push(t + '\n[/table]');
                continue;
            }
            // 列表：- * + 无序，1. 有序（连续行合并为一块）
            if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
                const ordered = /^\s*\d+\.\s+/.test(line);
                const items = [];
                while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
                    items.push(lines[i].replace(/^\s*([-*+]|\d+\.)\s+/, ''));
                    i++;
                }
                out.push((ordered ? '[olist]' : '[list]') + '\n' + items.map(s => '[*]' + inline(s)).join('\n') + '\n' + (ordered ? '[/olist]' : '[/list]'));
                continue;
            }
            // 引用块：> 行；「引用自 作者：」识别为带作者引用
            if (/^\s*>\s?/.test(line)) {
                const buf = [];
                let author = '';
                while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
                    const q = lines[i].replace(/^\s*>\s?/, '');
                    const am = q.match(/^引用自\s*(.+?)：\s*$/);
                    if (am && !buf.length) author = am[1];
                    else buf.push(q);
                    i++;
                }
                out.push((author ? '[quote=' + author + ']' : '[quote]') + buf.join('\n') + '[/quote]');
                continue;
            }
            out.push(line.trim() === '' ? '' : inline(line));
            i++;
        }
        return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    }

    function openMdDialog(ta) {
        const mask = document.createElement('div');
        mask.className = 'sre-dlg-mask';
        mask.innerHTML = '<div class="sre-dlg sre-dlg-wide">' +
            '<div class="sre-dlg-label">粘贴 Markdown 文本，转换为 Steam BBCode 后插入输入框光标处</div>' +
            '<textarea class="sre-dlg-ta" spellcheck="false" placeholder="支持：# 标题、**加粗**、*斜体*、~~删除线~~、列表、> 引用、表格、```代码块```、[文字](链接)、||剧透||"></textarea>' +
            '<div class="sre-dlg-btns"><a href="javascript:void(0)" class="sre-dlg-btn sre-dlg-cancel"><span>取消</span></a>' +
            '<a href="javascript:void(0)" class="sre-dlg-btn sre-dlg-ok"><span>转换并插入</span></a></div></div>';
        document.body.appendChild(mask);
        const mdIn = mask.querySelector('.sre-dlg-ta');
        function close() {
            mask.removeEventListener('keydown', onKey, true);
            mask.remove();
            ta.focus();
        }
        function submit() {
            const md = mdIn.value;
            close();
            if (md.trim()) insertBlock(ta, mdToBBCode(md));
        }
        function onKey(e) {
            if (e.isComposing || e.keyCode === 229) return;
            if (e.key === 'Escape') { e.preventDefault(); close(); }
        }
        mask.addEventListener('keydown', onKey, true);
        mask.querySelectorAll('.sre-dlg-btn').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
        mask.querySelector('.sre-dlg-cancel').addEventListener('click', e => { e.preventDefault(); close(); });
        mask.querySelector('.sre-dlg-ok').addEventListener('click', e => { e.preventDefault(); submit(); });
        mask.addEventListener('mousedown', e => { if (e.target === mask) close(); });
        mdIn.focus();
    }

    // 单输入框样式化弹窗（替代 window.prompt，Esc 取消 / Enter 确定）
    function openPromptDialog(ta, label, onSubmit) {
        const mask = document.createElement('div');
        mask.className = 'sre-dlg-mask';
        mask.innerHTML = '<div class="sre-dlg">' +
            '<div class="sre-dlg-field"><div class="sre-dlg-label">' + label + '</div>' +
            '<input type="text" class="sre-dlg-input" spellcheck="false"></div>' +
            '<div class="sre-dlg-btns"><a href="javascript:void(0)" class="sre-dlg-btn sre-dlg-cancel"><span>取消</span></a>' +
            '<a href="javascript:void(0)" class="sre-dlg-btn sre-dlg-ok"><span>确定</span></a></div></div>';
        document.body.appendChild(mask);
        const input = mask.querySelector('.sre-dlg-input');
        function close() {
            mask.removeEventListener('keydown', onKey, true);
            mask.remove();
            ta.focus();
        }
        function submit() {
            const v = input.value;
            close();
            onSubmit(v);
        }
        function onKey(e) {
            if (e.isComposing || e.keyCode === 229) return;
            if (e.key === 'Escape') { e.preventDefault(); close(); }
            else if (e.key === 'Enter') { e.preventDefault(); submit(); }
        }
        mask.addEventListener('keydown', onKey, true);
        mask.querySelectorAll('.sre-dlg-btn').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
        mask.querySelector('.sre-dlg-cancel').addEventListener('click', e => { e.preventDefault(); close(); });
        mask.querySelector('.sre-dlg-ok').addEventListener('click', e => { e.preventDefault(); submit(); });
        mask.addEventListener('mousedown', e => { if (e.target === mask) close(); });
        input.focus();
    }

    // ---------- 表格尺寸选择器（最多 9x9） ----------
    let closeGridPop = null;

    function insertTable(ta, rows, cols) {
        let t = '[table]\n[tr]';
        for (let c = 0; c < cols; c++) t += '[th]表头' + (c + 1) + '[/th]';
        t += '[/tr]';
        for (let r = 0; r < rows - 1; r++) {
            t += '\n[tr]';
            for (let c = 0; c < cols; c++) t += '[td]内容[/td]';
            t += '[/tr]';
        }
        t += '\n[/table]';
        insertBlock(ta, t);
    }

    function openTablePicker(anchor, ta) {
        if (closeGridPop) {
            const same = closeGridPop.anchor === anchor;
            closeGridPop();
            if (same) return;
        }
        const MAX = 9;
        const pop = document.createElement('div');
        pop.className = 'sre-grid-pop';
        pop.innerHTML = '<div class="sre-grid-body"><div class="sre-grid"></div><div class="sre-grid-size"></div></div>';
        const grid = pop.querySelector('.sre-grid');
        grid.style.gridTemplateColumns = 'repeat(' + MAX + ', 14px)';
        const label = pop.querySelector('.sre-grid-size');
        const cells = [];
        let curR = 2, curC = 2;
        function paint() {
            cells.forEach(el => {
                el.className = 'sre-grid-cell' + (+el.dataset.c <= curC && +el.dataset.r <= curR ? ' sre-grid-on' : '');
            });
            label.textContent = curC + ' x ' + curR;
        }
        for (let r = 1; r <= MAX; r++) {
            for (let c = 1; c <= MAX; c++) {
                const cell = document.createElement('div');
                cell.className = 'sre-grid-cell';
                cell.dataset.r = r;
                cell.dataset.c = c;
                cell.addEventListener('mousedown', e => e.preventDefault());
                cell.addEventListener('mouseenter', () => { curC = +cell.dataset.c; curR = +cell.dataset.r; paint(); });
                cell.addEventListener('click', () => { close(); insertTable(ta, +cell.dataset.r, +cell.dataset.c); });
                grid.appendChild(cell);
                cells.push(cell);
            }
        }
        paint();
        document.body.appendChild(pop);
        const ar = anchor.getBoundingClientRect();
        pop.style.left = Math.max(8, Math.min(ar.left, window.innerWidth - pop.offsetWidth - 8)) + 'px';
        pop.style.top = (ar.bottom + 4 + window.scrollY) + 'px';
        function close() {
            if (closeGridPop === close) closeGridPop = null;
            document.removeEventListener('mousedown', onDoc, true);
            document.removeEventListener('keydown', onEsc, true);
            pop.remove();
        }
        closeGridPop = close;
        close.anchor = anchor;
        function onDoc(e) { if (!pop.contains(e.target) && !anchor.contains(e.target)) close(); }
        function onEsc(e) { if (e.key === 'Escape') { e.preventDefault(); close(); } }
        document.addEventListener('mousedown', onDoc, true);
        document.addEventListener('keydown', onEsc, true);
    }

    // ---------- 快捷键：Ctrl+B/I/U、Ctrl+K 链接、Ctrl+Shift+S 剧透、Ctrl+Alt+1/2/3 标题 ----------
    function bindShortcuts(ta) {
        ta.addEventListener('keydown', e => {
            if (e.isComposing || e.keyCode === 229) return; // 中文输入法组合中
            const mod = e.ctrlKey || e.metaKey;
            if (!mod) return;
            const k = String(e.key || '').toLowerCase();
            const run = fn => { e.preventDefault(); e.stopPropagation(); fn(); };
            if (e.shiftKey && !e.altKey && k === 's') run(() => wrapSelection(ta, '[spoiler]', '[/spoiler]', '防剧透文本'));
            else if (e.altKey && (k === '1' || k === '2' || k === '3')) run(() => wrapSelection(ta, '[h' + k + ']', '[/h' + k + ']', '标题文本'));
            else if (!e.shiftKey && !e.altKey && k === 'b') run(() => wrapSelection(ta, '[b]', '[/b]', '粗体文本'));
            else if (!e.shiftKey && !e.altKey && k === 'i') run(() => wrapSelection(ta, '[i]', '[/i]', '斜体文本'));
            else if (!e.shiftKey && !e.altKey && k === 'u') run(() => wrapSelection(ta, '[u]', '[/u]', '下划线文本'));
            else if (!e.shiftKey && !e.altKey && k === 'k') run(() => openLinkDialog(ta));
        });
    }

    // ---------- 草稿自动保存（localStorage，7 天过期） ----------
    const DRAFT_PREFIX = 'sre_draft_';
    const DRAFT_TTL = 7 * 24 * 3600 * 1000;

    function draftKey(ta) {
        return DRAFT_PREFIX + location.hostname + location.pathname + '#' + (ta.id || 'input');
    }

    function saveDraft(ta) {
        try {
            const v = ta.value;
            if (!v.trim()) { localStorage.removeItem(draftKey(ta)); return; }
            localStorage.setItem(draftKey(ta), JSON.stringify({ v: v, t: Date.now() }));
        } catch (e) {}
    }

    function loadDraft(ta) {
        try {
            const raw = localStorage.getItem(draftKey(ta));
            if (!raw) return null;
            const o = JSON.parse(raw);
            if (!o || !o.v || Date.now() - (o.t || 0) > DRAFT_TTL) { localStorage.removeItem(draftKey(ta)); return null; }
            return o.v;
        } catch (e) { return null; }
    }

    // 启动时清理过期/损坏草稿，避免存储只增不减
    function gcDrafts() {
        try {
            Object.keys(localStorage).forEach(k => {
                if (k.indexOf(DRAFT_PREFIX) !== 0) return;
                try {
                    const o = JSON.parse(localStorage.getItem(k));
                    if (!o || !o.v || Date.now() - (o.t || 0) > DRAFT_TTL) localStorage.removeItem(k);
                } catch (e) { localStorage.removeItem(k); }
            });
        } catch (e) {}
    }

    // ==================== 字数统计 ====================

    function updateCounter(ta) {
        const counter = ta._sreCounter;
        if (!counter) return;
        const len = ta.value.length;
        counter.textContent = len + ' / ' + CFG.MAX_LEN;
        counter.style.color = len > CFG.MAX_LEN ? '#e58c8c' : (len > CFG.MAX_LEN * 0.9 ? '#e5c58c' : '#8f98a0');
    }

    // ==================== BBCode 预览渲染 ====================
    // 渲染思路（参考 GitHub 开源 Steam BBCode 解析器的通用做法）：
    // 先整体 HTML 转义防 XSS，再用占位符保护 [noparse]/[code]，
    // 之后按标签逐类正则替换，最后把剩余换行转为 <br>

    function escHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    // 链接地址白名单校验，拦截 javascript:/data:/vbscript:
    function safeUrl(url) {
        const u = url.trim();
        if (/^(javascript|data|vbscript):/i.test(u)) return '#';
        if (/^(https?:\/\/|\/\/)/i.test(u)) return u;
        return 'http://' + u;
    }

    function renderBBCode(src) {
        // 1. 占位符保护 [noparse] 与 [code]
        const stash = [];
        const stashHtml = html => { stash.push(html); return '\x00SRE' + (stash.length - 1) + '\x00'; };
        let html = escHtml(src)
            .replace(/\[noparse\]([\s\S]*?)\[\/noparse\]/gi, (_, c) => stashHtml(c))
            .replace(/\[code\]([\s\S]*?)\[\/code\]/gi, (_, c) => stashHtml('<pre class="sre-pcode">' + c.replace(/^\n+|\n+$/g, '') + '</pre>'));

        // 2. 简单标签
        html = html
            .replace(/\[h1\]([\s\S]*?)\[\/h1\]/gi, '<h3 class="sre-ph">$1</h3>')
            .replace(/\[h2\]([\s\S]*?)\[\/h2\]/gi, '<h4 class="sre-ph">$1</h4>')
            .replace(/\[h3\]([\s\S]*?)\[\/h3\]/gi, '<h5 class="sre-ph">$1</h5>')
            .replace(/\[b\]([\s\S]*?)\[\/b\]/gi, '<b>$1</b>')
            .replace(/\[i\]([\s\S]*?)\[\/i\]/gi, '<i>$1</i>')
            .replace(/\[u\]([\s\S]*?)\[\/u\]/gi, '<u>$1</u>')
            .replace(/\[strike\]([\s\S]*?)\[\/strike\]/gi, '<del>$1</del>')
            .replace(/\[hr\]\s*\[\/hr\]/gi, '<hr class="sre-phr">')
            .replace(/\[hr\]/gi, '<hr class="sre-phr">');

        // 3. 链接
        html = html
            .replace(/\[url=([^\]]*)\]([\s\S]*?)\[\/url\]/gi, (_, u, t) => `<a class="sre-plink" href="${safeUrl(escHtml(u))}" target="_blank" rel="noopener noreferrer">${t}</a>`)
            .replace(/\[url\]([\s\S]*?)\[\/url\]/gi, (_, u) => `<a class="sre-plink" href="${safeUrl(escHtml(u))}" target="_blank" rel="noopener noreferrer">${u}</a>`);

        // 4. 引用
        html = html
            .replace(/\[quote=([^\]]*)\]([\s\S]*?)\[\/quote\]/gi, (_, a, t) => `<blockquote class="sre-pquote"><span class="sre-pquote-a">引用自 ${a}：</span>${t}</blockquote>`)
            .replace(/\[quote\]([\s\S]*?)\[\/quote\]/gi, '<blockquote class="sre-pquote">$1</blockquote>');

        // 5. 剧透
        html = html.replace(/\[spoiler\]([\s\S]*?)\[\/spoiler\]/gi, '<span class="sre-pspoiler" title="点击显示">$1</span>');

        // 6. 列表
        const parseItems = c => c.split(/\[\*\]/).map(s => s.trim()).filter(Boolean).map(s => `<li>${s}</li>`).join('');
        html = html
            .replace(/\[olist\]([\s\S]*?)\[\/olist\]/gi, (_, c) => `<ol>${parseItems(c)}</ol>`)
            .replace(/\[list\]([\s\S]*?)\[\/list\]/gi, (_, c) => `<ul>${parseItems(c)}</ul>`);

        // 7. 表格（支持 noborder / equalcells 属性）
        html = html.replace(/\[table([^\]]*)\]([\s\S]*?)\[\/table\]/gi, (_, attrs, c) => {
            const cls = /noborder\s*=\s*1/i.test(attrs) ? ' class="sre-ptable sre-pnoborder"' : ' class="sre-ptable"';
            const eq = /equalcells\s*=\s*1/i.test(attrs) ? ' style="width:100%;table-layout:fixed"' : '';
            const body = c.replace(/\[tr\]([\s\S]*?)\[\/tr\]/gi, (_, r) =>
                `<tr>${r.replace(/\[th\]([\s\S]*?)\[\/th\]/gi, '<th>$1</th>').replace(/\[td\]([\s\S]*?)\[\/td\]/gi, '<td>$1</td>')}</tr>`);
            return `<table${cls}${eq}>${body}</table>`;
        });

        // 8. 剩余换行 → <br>（占位符里的 \x00 不会被误伤）
        html = html.replace(/\n/g, '<br>');

        // 9. 还原占位符
        html = html.replace(/\x00SRE(\d+)\x00/g, (_, i) => stash[+i]);
        return html;
    }

    function updatePreview(ta) {
        const pane = ta._srePreview;
        if (!pane || !pane.classList.contains('sre-open')) return;
        const src = ta.value;
        pane.innerHTML = src.trim() ? renderBBCode(src) : '<div class="sre-pempty">输入内容后这里会实时显示评测的最终效果</div>';
    }

    function togglePreview(ta, btn) {
        const pane = ta._srePreview;
        const open = pane.classList.toggle('sre-open');
        btn.classList.toggle('sre-on', open);
        if (open) updatePreview(ta);
    }

    // 剧透块点击显示（事件委托，无需每次渲染后重新绑定）
    document.addEventListener('click', e => {
        if (e.target && e.target.classList && e.target.classList.contains('sre-pspoiler')) {
            e.target.classList.toggle('sre-reveal');
        }
    });

    // ==================== 商店页控制区重排（v1.0.1） ====================
    // 商店页评测编辑区各元素重排进编辑器容器，最终结构：
    //   「更新您对 XX 的评测」标题 → 编辑器最顶部
    //   说明文字（您认为这款游戏有什么优点或缺点？…）
    //   选项行（可见性/语言/PC配置/允许留言/格式帮助）→ 说明下方，严格一行
    //   工具栏
    //   评测输入框（宽度跟随容器，高度可拖拽调整）
    //   字数统计条
    //   提交行（推荐是/否 + 「更新评测」按钮，位于预览区上方）
    //   预览区
    //   原右侧控制区整列（div.controls）自动隐藏
    // 新版商店页（标题内含 Svelte 展开收起按钮 .es_review_toggle）时，
    // 标题与说明文字保持 Steam 原位不搬移，避免破坏其组件导致编辑区消失
    // 全部元素的功能依赖 id 与事件绑定，搬移不影响。

    // 精简选项文字（原始文字保留在悬停提示里）
    function shortenOptionLabels(root) {
        const map = {
            AttachedPCHardware: 'PC配置',
            ReviewReceivedCompensation: '免费获取',
            EnableReviewComments: '允许留言'
        };
        Object.entries(map).forEach(([id, text]) => {
            const label = root.querySelector('label[for="' + id + '"]');
            if (label && !label._sreShortened) {
                label.title = label.textContent.replace(/\s+/g, ' ').trim(); // 悬停可看原始完整说明
                label.textContent = text;
                label._sreShortened = true;
            }
        });
    }

    function arrangeStoreControls(ta) {
        const wrap = ta.closest('.sre-wrap');
        if (!wrap) return;
        // 控制区必须与评测框同属 #review_create，避免误抓其他区域的同名结构
        const scope = ta.closest('#review_create') || document;

        // Steam 可能渐进式渲染编辑区，各部件允许分批搬移，函数保持幂等可反复重试；
        // 若 Steam 重建后产生新的同名元素，先移除容器内的旧副本。
        // 注意：新版商店页（如「剑星」）的标题内嵌 Svelte 组件的展开/收起按钮（.es_review_toggle），
        // 搬移 Svelte 渲染的节点会破坏组件锚点，点「收起/编辑」后 Steam 重渲染会让编辑区消失，
        // 因此检测到该按钮时保持标题与说明文字原地不动（Svelte 模式）
        const h2 = scope.querySelector('h2');
        const svelteMode = !!(h2 && h2.querySelector('.es_review_toggle'));
        let desc = scope.querySelector('#review_describe');
        if (svelteMode) {
            desc = null; // Svelte 模式：标题与说明文字都留在 Steam 原始位置
        } else {
            if (h2 && !wrap.contains(h2)) {
                wrap.querySelectorAll('h2').forEach(x => x.remove());
                wrap.insertBefore(h2, wrap.firstChild);
            }
            if (desc && !wrap.contains(desc)) {
                wrap.querySelectorAll('#review_describe').forEach(x => x.remove());
                wrap.insertBefore(desc, wrap.contains(h2) ? h2.nextSibling : wrap.firstChild);
            }
        }

        // 选项行：可见性 / 语言 / PC配置 / 允许留言 / 格式帮助（免费获取仅新评测流程出现）
        // Steam 对 .review_controls_subctn 内部有纵向堆叠规则，因此不打平就排不成一行。
        // 做法：把每组里的 controlblock 直接搬进选项行，并用内联样式强制水平排列
        // （内联样式可覆盖 Steam 的后代选择器），控制区未渲染出来时跳过，等下次重试
        const controls = scope.querySelector('.review_controls');
        if (controls && !wrap.contains(controls)) {
            const subctns = controls.querySelectorAll('.review_controls_subctn');
            if (subctns.length) {
                let optionsRow = wrap.querySelector('.sre-options-row');
                if (!optionsRow) {
                    optionsRow = document.createElement('div');
                    optionsRow.className = 'sre-options-row';
                    wrap.insertBefore(optionsRow, wrap.contains(desc) ? desc.nextSibling : wrap.firstChild);
                }
                subctns.forEach(s => {
                    s.querySelectorAll('.controlblock').forEach(el => {
                        el.style.cssText = 'display:inline-flex;align-items:center;gap:6px;margin:0;padding:0;white-space:nowrap;';
                        // 若 controlblock 内还有单个包裹层，一并水平化
                        if (el.children.length === 1) {
                            el.children[0].style.cssText = 'display:inline-flex;align-items:center;gap:6px;margin:0;padding:0;white-space:nowrap;';
                        }
                        optionsRow.appendChild(el);
                    });
                });
            }
        }

        // 推荐是/否 与「更新评测」都放到预览区上方的提交行（不再放输入框内）。
        // 注意：真实页面上这两样并不在 .review_controls 里，而在
        // div.controls > .review_controls_row 中，因此要在更大范围内查找
        if (!wrap._sreInboxBuilt) {
            const row = scope.querySelector('.review_controls_row');
            const voteCtn = row && row.querySelector('#VoteUpDownBtnCtn');
            const submit = row && row.querySelector('#recommendation_submit');
            if (voteCtn && submit) {
                const submitBar = document.createElement('div');
                submitBar.className = 'sre-submitbar';
                const vote = document.createElement('span');
                vote.className = 'sre-vote';
                vote.appendChild(voteCtn);
                submitBar.appendChild(vote);
                submitBar.appendChild(submit);
                const preview = ta._srePreview;
                if (preview && wrap.contains(preview)) wrap.insertBefore(submitBar, preview);
                else wrap.appendChild(submitBar);
                wrap._sreInboxBuilt = true;
            }
        }

        // subctn 可能先以空壳出现、文字稍后才填入，每次都补跑一遍短标签处理（幂等）
        const optionsRow = wrap.querySelector('.sre-options-row');
        if (optionsRow) shortenOptionLabels(optionsRow);

        // 让编辑器宽度与外层边框一致。两层处理：
        // 1) 原 .content 会为右侧控制列预留边距或浮动，控制列隐藏后占位仍在；
        // 2) 新版页面（Augmented Steam 的 es_review_section）是自适应列布局，
        //    内容列会被压缩成内容固有宽度——没开预览时编辑框不满宽，开了才正常。
        // 因此清掉占位后，再按「外层右边缘 - 编辑器左边缘」实测设置像素宽度，
        // 使宽度与预览开关无关
        if (!wrap._sreWidthFixed) {
            const contentBox = ta.closest('.content');
            if (contentBox) {
                const cs = getComputedStyle(contentBox);
                if (parseFloat(cs.marginRight) > 2 || cs.float !== 'none' || cs.display === 'inline-block') {
                    contentBox.style.marginRight = '0';
                    contentBox.style.float = 'none';
                    contentBox.style.width = 'auto';
                }
            }
            const outer = ta.closest('.es_review_section') || ta.closest('#review_create') || scope;
            if (outer && outer.clientWidth > 300) {
                const or = outer.getBoundingClientRect();
                const wr = wrap.getBoundingClientRect();
                const w = Math.round(or.right - wr.left - 2);
                if (w > 300 && w > wr.width) wrap.style.width = w + 'px';
            }
            wrap._sreWidthFixed = true;
        }

        // 原控制区（div.controls 是编辑框右侧的整列）：推荐行内容与选项组
        // 都搬完后整体隐藏，保证编辑器右侧不留任何东西
        const controlsBox = scope.querySelector('.controls');
        if (controlsBox && wrap._sreInboxBuilt &&
            !(controls && controls.querySelector('.review_controls_subctn .controlblock'))) {
            controlsBox.style.display = 'none';
        }
    }

    // ==================== 工具栏 UI ====================

    const STYLE = `
.sre-toolbar{display:flex;align-items:center;flex-wrap:wrap;gap:4px;background:linear-gradient(180deg,#2e3843,#242e39);
border:1px solid #3d4450;border-bottom:none;border-radius:6px 6px 0 0;padding:5px 8px;margin-bottom:-1px;
font-family:"Motiva Sans",Arial,"Microsoft YaHei",sans-serif;user-select:none}
.sre-toolbar .sre-sep{width:1px;height:18px;background:#4b5563;margin:0 4px}
.sre-toolbar button{background:transparent;border:1px solid transparent;border-radius:3px;color:#c6d4df;
font-size:12px;line-height:1;padding:4px 8px;cursor:pointer;font-family:inherit}
.sre-toolbar button:hover{background:#3d5975;color:#fff;border-color:#5c8f3e}
.sre-toolbar button:active{background:#2a475e}
.sre-toolbar .sre-bold{font-weight:bold;font-family:Georgia,serif}
.sre-toolbar .sre-italic{font-style:italic;font-family:Georgia,serif}
.sre-toolbar .sre-underline{text-decoration:underline}
.sre-toolbar .sre-strike{text-decoration:line-through}
.sre-toolbar .sre-h1{font-size:15px;font-weight:bold}
.sre-toolbar .sre-h2{font-size:13px;font-weight:bold}
.sre-toolbar .sre-h3{font-size:12px;font-weight:bold}
.sre-countbar{display:flex;justify-content:flex-end;background:#242e39;border:1px solid #3d4450;border-top:none;
border-radius:0 0 6px 6px;padding:2px 10px 4px}
.sre-count{font-size:11px;color:#8f98a0;font-family:inherit}
.sre-toolbar .sre-on{background:#417a2b;border-color:#5c8f3e;color:#d3f0bd}
/* 预览区（模仿 Steam 评测的深色渲染样式） */
.sre-preview{display:none;background:#16202d;border:1px solid #32455f;border-radius:6px;margin-top:8px;padding:14px 18px;
color:#c6d4df;font-size:13px;line-height:1.7;font-family:"Motiva Sans",Arial,"Microsoft YaHei",sans-serif;overflow-x:auto}
.sre-preview.sre-open{display:block}
.sre-preview h3.sre-ph{font-size:17px;color:#fff;font-weight:bold;margin:10px 0 6px}
.sre-preview h4.sre-ph{font-size:15px;color:#d0d8e0;font-weight:bold;margin:8px 0 5px}
.sre-preview h5.sre-ph{font-size:13px;color:#b8c2cc;font-weight:bold;margin:7px 0 4px}
.sre-preview .sre-plink{color:#66c0f4;text-decoration:none}
.sre-preview .sre-plink:hover{text-decoration:underline}
.sre-preview .sre-phr{border:none;border-top:1px solid #32455f;margin:12px 0}
.sre-preview .sre-pquote{border-left:3px solid #4c6b8a;background:#1e2834;margin:8px 0;padding:6px 12px;color:#9aa8b4;font-size:12px}
.sre-preview .sre-pquote .sre-pquote-a{display:block;color:#66c0f4;font-size:11px;margin-bottom:3px}
.sre-preview .sre-pspoiler{background:#101822;color:transparent;border-radius:3px;padding:0 4px;cursor:pointer}
.sre-preview .sre-pspoiler.sre-reveal{background:transparent;color:inherit;cursor:default}
.sre-preview .sre-pcode{background:#101822;border:1px solid #32455f;border-radius:3px;padding:8px 12px;
font-family:Consolas,monospace;font-size:12px;color:#d3e0d3;overflow-x:auto;margin:8px 0;white-space:pre-wrap}
.sre-preview .sre-ptable{border-collapse:collapse;margin:8px 0}
.sre-preview .sre-ptable th,.sre-preview .sre-ptable td{border:1px solid #32455f;padding:4px 10px;font-size:12px}
.sre-preview .sre-ptable th{background:#1e2834;color:#fff;font-weight:bold}
.sre-preview .sre-ptable.sre-pnoborder th,.sre-preview .sre-ptable.sre-pnoborder td{border:none}
.sre-preview ul,.sre-preview ol{margin:6px 0;padding-left:26px}
.sre-preview .sre-pempty{color:#56697a;font-size:12px;text-align:center;padding:6px 0}
/* 说明文字（标题下方，全宽） */
.sre-wrap #review_describe{font-size:12px;color:#8f98a0;line-height:1.6;margin:0 0 6px}
.sre-wrap #review_describe a{color:#66c0f4}
/* 选项行（说明文字下方，严格一行，不换行） */
.sre-wrap .sre-options-row{display:flex!important;flex-wrap:nowrap!important;align-items:center;
gap:2px 12px;font-size:12px;margin:0 0 8px;white-space:nowrap}
/* 各分组（可见性/语言/复选框/格式帮助）：覆盖 Steam 自带的宽度与浮动，
   否则 148px 的右栏宽度会把每组压到换行堆叠 */
.sre-wrap .sre-options-row .review_controls_subctn{display:flex!important;flex-wrap:nowrap!important;
align-items:center;gap:2px 12px;margin:0!important;padding:0!important;border:none!important;
background:none!important;float:none!important;width:auto!important;max-width:none!important;min-width:0}
.sre-wrap .sre-options-row .review_controls_subctn::after{content:none!important}
.sre-wrap .sre-options-row .controlblock{margin:0!important;padding:0!important;white-space:nowrap;
float:none!important;width:auto!important;max-width:none!important;display:flex!important;
align-items:center;gap:6px}
.sre-wrap .sre-options-row label{white-space:nowrap;cursor:pointer}
.sre-wrap .sre-options-row select{font-size:12px;width:auto!important;max-width:120px;min-width:0}
/* 移入编辑器顶部的标题 */
.sre-wrap h2{margin:0 0 4px;font-size:16px;color:#fff;font-weight:normal}
.sre-wrap h2 .btnv6_lightblue_blue{vertical-align:middle}
/* 输入框：宽度跟随容器撑满外层，高度可拖拽调整 */
.sre-wrap{max-width:100%}
.sre-wrap .sre-ta-box{position:relative}
.sre-wrap .sre-ta-box textarea{display:block;width:100%!important;max-width:100%!important;min-width:0;
resize:vertical!important;overflow:auto!important;min-height:160px}
/* 提交行：推荐 是/否（左） + 更新评测按钮（右），位于预览区上方 */
.sre-submitbar{display:flex;justify-content:space-between;align-items:center;gap:10px;
background:#242e39;border:1px solid #3d4450;border-radius:6px;margin-top:8px;padding:6px 10px}
.sre-submitbar .sre-vote{display:flex;align-items:center;gap:6px}
.sre-submitbar #recommendation_submit{background:linear-gradient(135deg,#75b022 5%,#58851b 95%);border-radius:2px;
padding:3px 14px;cursor:pointer;font-size:12px}
.sre-submitbar #recommendation_submit span{color:#d2efa9;font-size:12px}
.sre-submitbar #recommendation_submit:hover{filter:brightness(1.15)}
/* 表格尺寸选择器（迁移自 Steam-Text-Editing-Enhancer，最多 9x9） */
.sre-grid-pop{position:absolute;z-index:2147483001;background:#2e3843;border:1px solid #3d4450;border-radius:4px;
box-shadow:0 4px 12px rgba(0,0,0,.5)}
.sre-grid-body{padding:10px 10px 6px}
.sre-grid{display:grid;gap:2px}
.sre-grid-cell{width:14px;height:14px;box-sizing:border-box;background:#1e2834;border:1px solid #3d4450;cursor:pointer}
.sre-grid-cell.sre-grid-on{background:#66c0f4;border-color:#66c0f4}
.sre-grid-size{margin-top:6px;line-height:1;text-align:center;color:#8f98a0;font-size:11px}
/* 链接对话框（样式化弹窗，替代 window.prompt） */
.sre-dlg-mask{position:fixed;inset:0;z-index:2147483000;background:rgba(20,26,33,.7);
display:flex;align-items:center;justify-content:center}
.sre-dlg{background:#2e3843;border:1px solid #3d4450;border-radius:6px;padding:16px 18px;width:320px;
box-shadow:0 8px 24px rgba(0,0,0,.6)}
.sre-dlg-field{margin-bottom:10px}
.sre-dlg-label{font-size:12px;color:#8f98a0;margin-bottom:4px}
.sre-dlg-input{width:100%;box-sizing:border-box;background:#1e2834;border:1px solid #3d4450;border-radius:3px;
color:#c6d4df;font-size:13px;padding:6px 8px;outline:none;font-family:inherit}
.sre-dlg-input:focus{border-color:#66c0f4}
.sre-dlg-err{font-size:11px;color:#8f98a0;margin:-4px 0 10px}
.sre-dlg-err-on{color:#e58c8c}
.sre-dlg-btns{display:flex;justify-content:flex-end;gap:8px;margin-top:6px}
.sre-dlg-btn{border-radius:2px;padding:5px 14px;font-size:12px;cursor:pointer}
.sre-dlg-btn span{pointer-events:none}
.sre-dlg-cancel{background:#3d4450;color:#c6d4df}
.sre-dlg-ok{background:linear-gradient(135deg,#75b022 5%,#58851b 95%);color:#d2efa9}
/* Markdown 转换对话框（MD转Steam 按钮） */
.sre-dlg-wide{width:560px;max-width:90vw}
.sre-dlg-ta{width:100%;height:180px;box-sizing:border-box;background:#1b2838;border:1px solid #3d4450;
border-radius:3px;color:#c6d4df;font-family:Consolas,monospace;font-size:12px;padding:8px;outline:none;resize:vertical}
.sre-dlg-ta:focus{border-color:#66c0f4}
/* 草稿恢复提示条 */
.sre-draftbar{display:flex;align-items:center;justify-content:space-between;background:#2e3843;
border:1px solid #3d4450;border-radius:4px;padding:6px 10px;margin:6px 0 0;font-size:12px;color:#c6d4df}
.sre-draftbar a{color:#66c0f4;cursor:pointer;margin-left:10px}
`;

    function injectStyle() {
        if (document.getElementById('sre-style')) return;
        const style = document.createElement('style');
        style.id = 'sre-style';
        style.textContent = STYLE;
        document.head.appendChild(style);
    }

    function buildToolbar(ta) {
        const bar = document.createElement('div');
        bar.className = 'sre-toolbar';

        BUTTONS.forEach(b => {
            if (b.sep) {
                const sep = document.createElement('span');
                sep.className = 'sre-sep';
                bar.appendChild(sep);
                return;
            }
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = b.label;
            // 悬停提示：附上标签预览（prompt 类按钮无固定标签则省略括号）
            const hint = b.open || (b.block ? b.block.split('\n')[0] : '');
            btn.title = b.title + (hint ? '（' + hint + '…）' : '');
            if (b.bold) btn.classList.add('sre-bold');
            if (b.italic) btn.classList.add('sre-italic');
            if (b.underline) btn.classList.add('sre-underline');
            if (b.strike) btn.classList.add('sre-strike');
            if (b.label.startsWith('H')) btn.classList.add('sre-' + b.label.toLowerCase());
            btn.addEventListener('mousedown', e => e.preventDefault()); // 防止抢走输入框选区
            btn.addEventListener('click', () => {
                if (b.preview) togglePreview(ta, btn);
                else if (b.table) openTablePicker(btn, ta);
                else if (b.block) insertBlock(ta, b.block);
                else if (b.prompt) handlePrompt(ta, b.prompt);
                else wrapSelection(ta, b.open, b.close, b.ph || '');
            });
            bar.appendChild(btn);
        });

        const countBar = document.createElement('div');
        countBar.className = 'sre-countbar';
        countBar.innerHTML = '<span class="sre-count"></span>';

        // 预览区（点「👁 预览」显示，实时同步）
        const preview = document.createElement('div');
        preview.className = 'sre-preview';

        // 包一层容器，把工具栏 / 输入框 / 字数条 / 预览区按顺序排列
        const wrap = document.createElement('div');
        wrap.className = 'sre-wrap';
        ta.parentNode.insertBefore(wrap, ta);
        wrap.appendChild(bar);
        // 输入框再包一层定位容器，供「输入框内操作条」（推荐是/否 + 更新评测）悬浮定位
        const taBox = document.createElement('div');
        taBox.className = 'sre-ta-box';
        wrap.appendChild(taBox);
        taBox.appendChild(ta);
        wrap.appendChild(countBar);
        wrap.appendChild(preview);

        ta._sreToolbar = bar;
        ta._sreCounter = countBar.querySelector('.sre-count');
        ta._srePreview = preview;
        ta.addEventListener('input', () => { updateCounter(ta); updatePreview(ta); saveDraft(ta); });
        bindShortcuts(ta);
        updateCounter(ta);

        // 草稿恢复：仅输入框为空时自动填入，避免覆盖 Steam 预填的已发布评测
        gcDrafts();
        const draft = ta.value.trim() ? null : loadDraft(ta);
        if (draft) {
            ta.value = draft;
            const dbar = document.createElement('div');
            dbar.className = 'sre-draftbar';
            dbar.innerHTML = '<span>已自动恢复之前未发布的草稿</span>';
            const drop = document.createElement('a');
            drop.textContent = '放弃草稿';
            drop.addEventListener('click', () => {
                try { localStorage.removeItem(draftKey(ta)); } catch (e) {}
                dbar.remove();
            });
            dbar.appendChild(drop);
            wrap.insertBefore(dbar, countBar);
            updateCounter(ta);
        }
        return bar;
    }

    // ==================== 注入目标 ====================

    // 评测输入框选择器：
    //   store 页「撰写/更新评测」编辑框  ->  #game_recommendation
    //   社区评测编辑页                  ->  #ReviewEditTextArea
    const TARGETS = ['#game_recommendation', '#ReviewEditTextArea'];

    function tryInject() {
        TARGETS.forEach(sel => {
            const ta = document.querySelector(sel);
            if (!ta) return;
            if (!ta._sreToolbar) {
                injectStyle();
                buildToolbar(ta);
            }
            // 重排允许未完成时反复重试（Steam 渐进式渲染的场景）
            if (sel === '#game_recommendation') arrangeWhenSafe(ta);
        });
    }

    let _sreArmDone = false;

    // 商店页：只有编辑器真正显示出来后才做重排。
    // Steam 会在页面加载后异步初始化评测编辑器（下拉框、事件绑定等），
    // 若在其初始化完成前就搬移 DOM，可能导致初始化失败、编辑区一片空白；
    // 因此默认只在 #review_container 可见时重排；隐藏时先挂「编辑评测」
    // 点击监听，点开后再延迟重排（给 Steam 的显示逻辑留出时间）。
    function arrangeWhenSafe(ta) {
        const container = ta.closest('#review_container');
        if (!container || getComputedStyle(container).display !== 'none') {
            try { arrangeStoreControls(ta); } catch (e) { /* 单次重排失败不影响其他功能 */ }
            return;
        }
        armArrangeOnEditClick();
    }

    function armArrangeOnEditClick() {
        if (_sreArmDone) return;
        const success = document.getElementById('recommendation_success');
        const btn = success && success.querySelector('#recommendation_submit');
        if (!btn) return;
        _sreArmDone = true;
        btn.addEventListener('click', () => {
            [400, 1500].forEach(delay => setTimeout(() => {
                const t = document.querySelector('#game_recommendation');
                if (t) { try { arrangeStoreControls(t); } catch (e) { /* 忽略 */ } }
            }, delay));
        }, { once: true });
    }

    function startObserver() {
        let timer = null;
        const observer = new MutationObserver(() => {
            clearTimeout(timer);
            timer = setTimeout(tryInject, CFG.OBS_DEBOUNCE);
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    // ==================== 启动 ====================

    function main() {
        if (window.top !== window.self) return; // @noframes 双保险
        tryInject();
        startObserver();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', main);
    } else {
        main();
    }
})();
