// ==UserScript==
// @name         Steam 评测编辑器
// @namespace    http://tampermonkey.net/
// @version      1.0.0
// @description  为 Steam 评测输入框添加 BBCode 格式工具栏：加粗、斜体、下划线、删除线、标题、列表、引用、剧透、代码、链接、表格、分隔线一键插入，并显示字数统计。标签清单与官方「格式帮助」完全一致。
// @author       SmallFork
// @match        https://store.steampowered.com/*
// @match        https://steamcommunity.com/*
// @grant        none
// @noframes
// @license      MIT
// @tag          Steam
// @homepageURL  https://steamkit.cn/
// @icon         data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='48' fill='%23171a21'/><rect x='24' y='24' width='52' height='52' rx='6' fill='%2366c0f4' opacity='.9'/><text x='50' y='60' font-size='34' font-weight='bold' text-anchor='middle' fill='%23171a21' font-family='Georgia'>B</text></svg>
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
        { label: '表格', title: '插入 3x3 表格模板', block: '[table]\n[tr]\n[th]表头1[/th] [th]表头2[/th] [th]表头3[/th]\n[/tr]\n[tr]\n[td]内容[/td] [td]内容[/td] [td]内容[/td]\n[/tr]\n[tr]\n[td]内容[/td] [td]内容[/td] [td]内容[/td]\n[/tr]\n[/table]' },
        { label: '分隔线', title: '水平分隔线', block: '[hr]' },
        { sep: true },
        { label: 'Ytb', title: '粘贴 YouTube 链接自动生成视频组件', prompt: 'youtube' },
        { label: '商店', title: '粘贴 Steam 商店链接自动生成游戏组件', prompt: 'store' },
        { sep: true },
        { label: '👁 预览', title: '切换实时预览', preview: true }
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
            const url = window.prompt('输入链接地址（可不含 http）：', '');
            if (url === null) return;
            const text = ta.value.slice(ta.selectionStart, ta.selectionEnd) || '网站链接';
            wrapSelection(ta, '[url=' + (url.trim() || 'store.steampowered.com') + ']', '[/url]', text);
        } else if (type === 'quote') {
            const author = window.prompt('输入被引用者昵称（留空为普通引用）：', '');
            if (author === null) return;
            const open = author.trim() ? '[quote=' + author.trim() + ']' : '[quote]';
            wrapSelection(ta, open, '[/quote]', '引用文本');
        } else if (type === 'youtube') {
            const url = window.prompt('粘贴 YouTube 视频链接：', '');
            if (url && url.trim()) insertBlock(ta, url.trim());
        } else if (type === 'store') {
            const url = window.prompt('粘贴 Steam 商店/创意工坊链接：', '');
            if (url && url.trim()) insertBlock(ta, url.trim());
        }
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
            btn.title = b.title + '（' + (b.open || b.block ? (b.open || '') + '…' : '') + '）';
            if (b.bold) btn.classList.add('sre-bold');
            if (b.italic) btn.classList.add('sre-italic');
            if (b.underline) btn.classList.add('sre-underline');
            if (b.strike) btn.classList.add('sre-strike');
            if (b.label.startsWith('H')) btn.classList.add('sre-' + b.label.toLowerCase());
            btn.addEventListener('mousedown', e => e.preventDefault()); // 防止抢走输入框选区
            btn.addEventListener('click', () => {
                if (b.preview) togglePreview(ta, btn);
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
        wrap.appendChild(ta);
        wrap.appendChild(countBar);
        wrap.appendChild(preview);

        ta._sreToolbar = bar;
        ta._sreCounter = countBar.querySelector('.sre-count');
        ta._srePreview = preview;
        ta.addEventListener('input', () => { updateCounter(ta); updatePreview(ta); });
        updateCounter(ta);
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
            if (!ta || ta._sreToolbar) return;
            injectStyle();
            buildToolbar(ta);
        });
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
