// ==UserScript==
// @name         Github Enhancement
// @name:zh-CN   Github 增强
// @namespace    http://tampermonkey.net/
// @version      0.0.4
// @description  High-speed download of Git Clone/SSH, Release, Raw, Code(ZIP) and other files
// @description:zh-CN  高速下载 Git Clone/SSH、Release、Raw、Code(ZIP) 等文件 (公益加速)、项目列表单文件快捷下载 (☁)
// @author       pdone
// @supportURL   https://github.com/pdone/jset/issues
// @homepageURL  https://github.com/pdone/jset
// @updateURL    https://raw.githubusercontent.com/pdone/jset/main/src/github-enhancement.user.js
// @downloadURL  https://raw.githubusercontent.com/pdone/jset/main/src/github-enhancement.user.js
// @icon         data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAMAAABEpIrGAAAABGdBTUEAALGPC/xhBQAAAAFzUkdCAK7OHOkAAACEUExURUxpcRgWFhsYGBgWFhcWFh8WFhoYGBgWFiUlJRcVFRkWFhgVFRgWFhgVFRsWFhgWFigeHhkWFv////////////r6+h4eHv///xcVFfLx8SMhIUNCQpSTk/r6+jY0NCknJ97e3ru7u+fn51BOTsPCwqGgoISDg6empmpoaK2srNDQ0FhXV3eXcCcAAAAXdFJOUwCBIZXMGP70BuRH2Ze/LpIMUunHkpQR34sfygAAAVpJREFUOMt1U+magjAMDAVb5BDU3W25b9T1/d9vaYpQKDs/rF9nSNJkArDA9ezQZ8wPbc8FE6eAiQUsOO1o19JolFibKCdHGHC0IJezOMD5snx/yE+KOYYr42fPSufSZyazqDoseTPw4lGJNOu6LBXVUPBG3lqYAOv/5ZwnNUfUifzBt8gkgfgINmjxOpgqUA147QWNaocLniqq3QsSVbQHNp45N/BAwoYQz9oUJEiE4GMGfoBSMj5gjeWRIMMqleD/CAzUHFqTLyjOA5zjNnwa4UCEZ2YK3khEcBXHjVBtEFeIZ6+NxYbPqWp1DLKV42t6Ujn2ydyiPi9nX0TTNAkVVZ/gozsl6FbrktkwaVvL2TRK0C8Ca7Hck7f5OBT6FFbLATkL2ugV0tm0RLM9fedDvhWstl8Wp9AFDjFX7yOY/lJrv8AkYuz7fuP8dv9izCYH+x3/LBnj9fYPBTpJDNzX+7cAAAAASUVORK5CYII=
// @match        *://github.com/*
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_openInTab
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_notification
// @grant        GM_setClipboard
// @grant        window.onurlchange
// @run-at       document-end
// @license      MIT
// ==/UserScript==

(function () {
    'use strict';

    // 跳过 iframe 中执行
    if (window.self !== window.top) {
        console.log('[Github Enhancement] 在 iframe 中运行，跳过执行');
        return;
    }

    console.log('[Github Enhancement] 脚本加载');

    // ============================================
    // 配置管理
    // ============================================
    const CONFIG = {
        storageKeys: {
            rawDownLink: 'menu_rawDownLink',
            gitClone: 'menu_gitClone',
            releaseBtnAfterName: 'menu_releaseBtnAfterName'
        },
        defaults: {
            rawDownLink: true,
            gitClone: true,
            releaseBtnAfterName: false
        },
        timeouts: {
            rawFile: 1000,
            rawDownLink: 2000,
            rawDownLinkEvent: 1000,
            debounce: 100
        },
        classes: {
            releaseSpeed: 'GE-RS',
            gitClone: 'GE-GC',
            gitCloneSsh: 'GE-GCS',
            gitClonePanel: 'GE-GCP',
            rawFile: 'GE-RF',
            fileDownLink: 'fileDownLink'
        },
        selectors: {
            boxFooter: '.Box-footer',
            fileRow: 'div.Box-row svg.octicon-file, .react-directory-filename-column>svg.color-fg-muted',
            rawButton: 'a[data-testid="raw-button"]'
        }
    };

    const URLS = {
        download: [
            ['https://gh-proxy.org/https://github.com', 'Global', '[Cloudflare (v4)] - 主站加速，全球高速分发，由 [gh-proxy.com] 提供'],
            ['https://v4.gh-proxy.org/https://github.com', 'IPv4', '[Cloudflare (v4) 优选] - 优选加速服务器，仅支持 IPv4 网络智能解析，由 [gh-proxy.com] 提供'],
            ['https://v6.gh-proxy.org/https://github.com', 'IPv6', '[Cloudflare (v4/v6) 优选] - 优选加速服务器，支持 IPv6/IPv4 网络智能解析，由 [gh-proxy.com] 提供'],
            ['https://cdn.gh-proxy.org/https://github.com', 'CDN', '[Fastly (v4)] - Fastly CDN 节点加速，该公益加速源由 [gh-proxy.com] 提供'],
            ['https://axisnow.gh-proxy.org/https://github.com', 'AxisNow', '[AxisNow (v4)] - axisnow 三网优选节点，仅支持 IPv4 网络，该公益加速源由 [gh-proxy.com] 提供'],
        ],
        clone: [
            ['https://gh-proxy.org/https://github.com', 'Global', '[Cloudflare (v4)] - 主站加速，全球高速分发，由 [gh-proxy.com] 提供'],
            ['https://v4.gh-proxy.org/https://github.com', 'IPv4', '[Cloudflare (v4) 优选] - 优选加速服务器，仅支持 IPv4 网络智能解析，由 [gh-proxy.com] 提供'],
            ['https://v6.gh-proxy.org/https://github.com', 'IPv6', '[Cloudflare (v4/v6) 优选] - 优选加速服务器，支持 IPv6/IPv4 网络智能解析，由 [gh-proxy.com] 提供'],
            ['https://cdn.gh-proxy.org/https://github.com', 'CDN', '[Fastly (v4)] - Fastly CDN 节点加速，该公益加速源由 [gh-proxy.com] 提供'],
            ['https://axisnow.gh-proxy.org/https://github.com', 'AxisNow', '[AxisNow (v4)] - axisnow 三网优选节点，仅支持 IPv4 网络，该公益加速源由 [gh-proxy.com] 提供'],
        ],
        cloneSsh: [
            ['ssh://git@ssh.github.com:443/', 'Github', '[Github] - Github 官方提供的 443 端口的 SSH（依然是 SSH 协议），适用于限制访问 22 端口的网络环境'],
        ],
        raw: [
            ['https://raw.githubusercontent.com', 'Github', '[Github] - 缓存：无（或很短）'],
            ['https://gh-proxy.org/https://raw.githubusercontent.com', 'Global', '[Cloudflare (v4)] - 主站加速，全球高速分发，由 [gh-proxy.com] 提供 - 缓存：有'],
            ['https://v4.gh-proxy.org/https://raw.githubusercontent.com', 'IPv4', '[Cloudflare (v4) 优选] - 优选加速服务器，仅支持 IPv4 网络智能解析，由 [gh-proxy.com] 提供 - 缓存：有'],
            ['https://v6.gh-proxy.org/https://raw.githubusercontent.com', 'IPv6', '[Cloudflare (v4/v6) 优选] - 优选加速服务器，支持 IPv6/IPv4 网络智能解析，由 [gh-proxy.com] 提供 - 缓存：有'],
            ['https://cdn.gh-proxy.org/https://raw.githubusercontent.com', 'CDN', '[Fastly (v4)] - Fastly CDN 节点加速，该公益加速源由 [gh-proxy.com] 提供 - 缓存：有'],
            ['https://axisnow.gh-proxy.org/https://raw.githubusercontent.com', 'AxisNow', '[AxisNow (v4)] - axisnow 三网优选节点，仅支持 IPv4 网络，该公益加速源由 [gh-proxy.com] 提供 - 缓存：有'],
        ]
    };

    const ICONS = [
        '<svg class="octicon octicon-cloud-download" aria-hidden="true" height="16" version="1.1" viewBox="0 0 16 16" width="16"><path d="M9 12h2l-3 3-3-3h2V7h2v5zm3-8c0-.44-.91-3-4.5-3C5.08 1 3 2.92 3 5 1.02 5 0 6.52 0 8c0 1.53 1 3 3 3h3V9.7H3C1.38 9.7 1.3 8.28 1.3 8c0-.17.05-1.7 1.7-1.7h1.3V5c0-1.39 1.56-2.7 3.2-2.7 2.55 0 3.13 1.55 3.2 1.8v1.2H12c.81 0 2.7.22 2.7 2.2 0 2.09-2.25 2.2-2.7 2.2h-2V11h2c2.08 0 4-1.16 4-3.5C16 5.06 14.08 4 12 4z"></path></svg>'
    ];

    // ============================================
    // 工具函数
    // ============================================
    const utils = {
        log(...args) {
            console.log('[Github Enhancement]', ...args);
        },

        error(...args) {
            console.error('[Github Enhancement]', ...args);
        },

        toggleVisibility(showSelector, hideSelector, container) {
            container.querySelectorAll(showSelector).forEach(el => el.style.display = 'inline');
            container.querySelectorAll(hideSelector).forEach(el => el.style.display = 'none');
        }
    };

    // ============================================
    // 状态管理
    // ============================================
    const state = {
        menuRawDownLinkId: null,
        menuGitCloneId: null,
        menuReleaseBtnAfterNameId: null,
        menuFeedBackId: null,
        observer: null,
        debounceTimer: null
    };

    // ============================================
    // 初始化配置
    // ============================================
    function initConfig() {
        try {
            [CONFIG.storageKeys.rawDownLink, CONFIG.storageKeys.gitClone, CONFIG.storageKeys.releaseBtnAfterName].forEach(key => {
                if (GM_getValue(key) == null) {
                    GM_setValue(key, CONFIG.defaults[key.replace('menu_', '')]);
                }
            });
        } catch (error) {
            utils.error('初始化配置失败:', error);
        }
    }

    // ============================================
    // 菜单命令
    // ============================================
    function registerMenuCommand() {
        try {
            if (state.menuFeedBackId) {
                [state.menuRawDownLinkId, state.menuGitCloneId, state.menuReleaseBtnAfterNameId, state.menuFeedBackId]
                    .forEach(id => id && GM_unregisterMenuCommand(id));
            }

            state.menuRawDownLinkId = GM_registerMenuCommand(
                `${GM_getValue(CONFIG.storageKeys.rawDownLink) ? '✅' : '❌'} 项目列表单文件快捷下载 (☁)`,
                () => toggleFeature(CONFIG.storageKeys.rawDownLink, '项目列表单文件快捷下载 (☁)')
            );

            state.menuGitCloneId = GM_registerMenuCommand(
                `${GM_getValue(CONFIG.storageKeys.gitClone) ? '✅' : '❌'} 添加 git clone 命令`,
                () => toggleFeature(CONFIG.storageKeys.gitClone, '添加 git clone 命令')
            );

            state.menuReleaseBtnAfterNameId = GM_registerMenuCommand(
                `${GM_getValue(CONFIG.storageKeys.releaseBtnAfterName) ? '✅' : '❌'} 加速按钮显示在包名后 (Release)`,
                () => toggleFeature(CONFIG.storageKeys.releaseBtnAfterName, '加速按钮显示在包名后 (Release)')
            );

            state.menuFeedBackId = GM_registerMenuCommand('💬 反馈 & 建议', () => {
                window.GM_openInTab('https://github.com/pdone/jset/issues', { active: true, insert: true, setParent: true });
            });
        } catch (error) {
            utils.error('注册菜单命令失败:', error);
        }
    }

    function toggleFeature(key, name) {
        try {
            const current = GM_getValue(key) === true;
            const newValue = !current;
            GM_setValue(key, newValue);
            GM_notification({
                text: `已${newValue ? '开启' : '关闭'} [${name}] 功能\n（点击刷新网页后生效）`,
                timeout: 3500,
                onclick: () => location.reload()
            });
            registerMenuCommand();
        } catch (error) {
            utils.error(`切换功能 ${key} 失败:`, error);
        }
    }

    // ============================================
    // URL 构建
    // ============================================
    function getDownloadUrls() {
        return URLS.download;
    }

    // ============================================
    // 样式管理
    // ============================================
    function injectStyles() {
        try {
            const styleId = 'GE-styles';
            if (document.getElementById(styleId)) return;

            const style = document.createElement('style');
            style.id = styleId;
            style.textContent = `
                .GE-RS a {
                    box-sizing: border-box;
                    height: 26px;
                    line-height: 24px;
                    padding: 0 6px;
                    margin-right: -1px;
                    border-radius: 2px;
                    background-color: var(--GE-background-color);
                    border-color: var(--borderColor-default);
                    font-size: 11px;
                    color: var(--GE-font-color);
                }
                .GE-GC, .GE-GCS { margin-top: 4px; }
            `;
            document.head.appendChild(style);
        } catch (error) {
            utils.error('注入样式失败:', error);
        }
    }

    function colorMode() {
        try {
            let backColor = '#ffffff', fontColor = '#888888';
            const root = document.lastElementChild;

            if (root?.dataset.colorMode === 'dark') {
                if (root.dataset.darkTheme === 'dark_dimmed') {
                    backColor = '#272e37';
                    fontColor = '#768390';
                } else {
                    backColor = '#161a21';
                    fontColor = '#97a0aa';
                }
            } else if (root?.dataset.colorMode === 'auto') {
                const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches ||
                    root.dataset.lightTheme?.indexOf('dark') > -1;
                if (isDark) {
                    if (root.dataset.darkTheme === 'dark_dimmed') {
                        backColor = '#272e37';
                        fontColor = '#768390';
                    } else if (root.dataset.darkTheme?.indexOf('light') === -1) {
                        backColor = '#161a21';
                        fontColor = '#97a0aa';
                    }
                }
            }

            let styleEl = document.getElementById('GE-Github');
            if (!styleEl) {
                styleEl = document.createElement('style');
                styleEl.id = 'GE-Github';
                styleEl.type = 'text/css';
            }
            styleEl.textContent = `.GE-RS a {--GE-background-color: ${backColor}; --GE-font-color: ${fontColor};}`;
            document.lastElementChild.appendChild(styleEl);
        } catch (error) {
            utils.error('设置主题模式失败:', error);
        }
    }

    // ============================================
    // Release 下载加速
    // ============================================
    function addRelease() {
        try {
            const footers = document.querySelectorAll(CONFIG.selectors.boxFooter);
            if (footers.length === 0 || !location.pathname.includes('/releases')) return;

            const downloadUrls = getDownloadUrls();
            // 加速按钮位置：关闭（默认）显示在行末尾，开启则紧跟包名之后
            const btnAfterName = GM_getValue(CONFIG.storageKeys.releaseBtnAfterName) === true;
            const btnBoxStyle = btnAfterName
                ? 'display: inherit; margin-left: 8px;'
                : document.documentElement.clientWidth > 755
                    ? 'margin-top: -3px; margin-left: 8px; display: inherit;'
                    : 'margin-left: -90px;';

            if (!document.getElementById('GE-RS-style')) {
                const style = document.createElement('style');
                style.id = 'GE-RS-style';
                style.textContent = '@media (min-width: 768px) {.Box-footer li.Box-row>div>span.color-fg-muted {min-width: 27px !important;}}';
                footers[0].appendChild(style);
            }

            footers.forEach(footer => {
                if (footer.querySelector(`.${CONFIG.classes.releaseSpeed}`)) return;

                footer.querySelectorAll('li.Box-row').forEach(row => {
                    // 新版 GitHub 把下载链接包进了 <span class="d-flex flex-items-start"> 里，不能再按 li.Box-row a 直接取
                    const link = row.querySelector('a[href*="/releases/download/"], a[href*="/archive/"]');
                    if (!link) return;

                    const hrefParts = link.href.split(location.host);
                    if (hrefParts.length < 2) return;

                    let anchor;
                    if (btnAfterName) {
                        // 包名之后：链接的父级就是「图标 + 包名」所在容器（新版是 <span>，旧版是左侧列）
                        anchor = link.parentElement;
                    } else {
                        // 行末尾：旧版取链接父级的下一个兄弟列（大小/时间列）
                        // 新版链接被 <span> 包住没有兄弟节点，回退到整行的最后一列
                        anchor = link.parentElement?.nextElementSibling;
                        if (!anchor || anchor.parentElement !== row) {
                            anchor = row.lastElementChild;
                        }
                    }
                    if (!anchor) return;

                    let html = `<div class="${CONFIG.classes.releaseSpeed}" style="${btnBoxStyle}">`;

                    downloadUrls.forEach(mirror => {
                        const url = mirror[3] !== undefined && hrefParts[1].includes('/archive/')
                            ? mirror[3] + hrefParts[1]
                            : mirror[0] + hrefParts[1];

                        html += `<a style="padding:0 6px; margin-right:-1px; border-radius:2px; background-color:var(--GE-background-color); border-color:var(--borderColor-default); font-size:11px; color:var(--GE-font-color);" class="btn" href="${url}" target="_blank" title="${mirror[2]}" rel="noreferrer noopener nofollow">${mirror[1]}</a>`;
                    });

                    html += '</div>';
                    anchor.insertAdjacentHTML('beforeend', html);
                });
            });
        } catch (error) {
            utils.error('添加 Release 加速按钮失败:', error);
        }
    }

    // ============================================
    // ZIP 下载加速
    // ============================================
    function addDownloadZip(target) {
        try {
            const html = target.querySelector('ul[class^=prc-ActionList-ActionList-]>li:last-child');
            if (!html) return;

            // 优先取弹窗里 Download ZIP 自己的链接（新版结构），取不到再回退解析页面内嵌 JSON 的 zipballUrl
            let zipUrl = html.querySelector('a[href^="/"][href$=".zip"]')?.getAttribute('href');
            if (!zipUrl) {
                const scriptEl = document.querySelector('react-partial[partial-name=repos-overview]>script[data-target="react-partial.embeddedData"]');
                const zipIndex = scriptEl?.textContent?.indexOf('"zipballUrl":"') ?? -1;
                if (zipIndex === -1) return;

                const hrefSlice = scriptEl.textContent.slice(zipIndex + 14);
                zipUrl = hrefSlice.slice(0, hrefSlice.indexOf('"'));
            }

            const downloadUrls = getDownloadUrls();
            let resultHtml = '';

            downloadUrls.forEach(mirror => {
                if (mirror[3] === '') return;

                const clone = html.cloneNode(true);
                const link = clone.querySelector('a[href$=".zip"]');
                const span = clone.querySelector('span[id]');

                if (!link) return;

                const url = mirror[3] !== undefined ? mirror[3] + zipUrl : mirror[0] + zipUrl;
                link.href = url;
                link.setAttribute('title', mirror[2].replaceAll('&#10;', '\n'));
                link.setAttribute('target', '_blank');
                link.setAttribute('rel', 'noreferrer noopener nofollow');
                if (span) span.textContent = 'Download ZIP ' + mirror[1];

                resultHtml += clone.outerHTML;
            });

            html.insertAdjacentHTML('afterend', resultHtml);
        } catch (error) {
            utils.error('添加 ZIP 下载加速失败:', error);
        }
    }

    // ============================================
    // Git Clone 加速
    // ============================================
    function clearGitClone(css) {
        try {
            document.querySelectorAll(css).forEach(el => el.remove());
        } catch (error) {
            utils.error('清理 Git Clone 元素失败:', error);
        }
    }

    function addGitClone(target) {
        try {
            const input = target.querySelector('input[value^="https:"]:not([title])');
            if (!input) return;

            // 镜像输入框就是输入框父级的下一个兄弟，已经有说明注入过了（切换标签页时 React 会重建面板，这里避免重复插入）
            if (input.parentElement?.nextElementSibling?.classList.contains(CONFIG.classes.gitClone)) return;

            const hrefSplit = input.value.split(location.host)[1];
            if (!hrefSplit) return;

            if (input.nextElementSibling) input.nextElementSibling.hidden = true;

            // 复制提示文案：旧版是 <p>，新版是 <span>
            const hintEl = input.parentElement?.nextElementSibling;
            if (hintEl && (hintEl.tagName === 'P' || hintEl.tagName === 'SPAN')) {
                hintEl.textContent += ' (↑点击上面文字可复制)';
            }

            let gitClonePrefix = '';
            if (GM_getValue(CONFIG.storageKeys.gitClone)) {
                gitClonePrefix = 'git clone ';
                input.value = gitClonePrefix + input.value;
                input.setAttribute('value', input.value);
            }

            let html = '';
            URLS.clone.forEach(mirror => {
                const clone = input.cloneNode(true);
                const url = mirror[0] + hrefSplit;

                clone.title = `${url}\n\n${mirror[2].replaceAll('&#10;', '\n')}\n\n提示：点击文字可直接复制`;
                clone.setAttribute('value', gitClonePrefix + url);
                html += `<div style="margin-top:4px;" class="${CONFIG.classes.gitClone} ${input.parentElement?.className || ''}">${clone.outerHTML}</div>`;
            });

            input.parentElement?.insertAdjacentHTML('afterend', html);

            const parent = input.parentElement?.parentElement;
            if (parent && !parent.classList.contains(CONFIG.classes.gitClonePanel)) {
                parent.classList.add(CONFIG.classes.gitClonePanel);
                parent.addEventListener('click', (e) => {
                    if (e.target.tagName === 'INPUT') {
                        GM_setClipboard(e.target.value);
                    }
                });
            }
        } catch (error) {
            utils.error('添加 Git Clone 加速失败:', error);
        }
    }

    function addGitCloneSsh(target) {
        try {
            const input = target.querySelector('input[value^="git@"]:not([title])');
            if (!input) return;

            // 镜像输入框就是输入框父级的下一个兄弟，已经有说明注入过了（切换标签页时 React 会重建面板，这里避免重复插入）
            if (input.parentElement?.nextElementSibling?.classList.contains(CONFIG.classes.gitCloneSsh)) return;

            const hrefSplit = input.value.split(':')[1];
            if (!hrefSplit) return;

            input.nextElementSibling && (input.nextElementSibling.hidden = true);

            // 复制提示文案：旧版是 <p>，新版是 <span>
            const hintEl = input.parentElement?.nextElementSibling;
            if (hintEl && (hintEl.tagName === 'P' || hintEl.tagName === 'SPAN')) {
                hintEl.textContent += ' (↑点击上面文字可复制)';
            }

            let gitClonePrefix = '';
            if (GM_getValue(CONFIG.storageKeys.gitClone)) {
                gitClonePrefix = 'git clone ';
                input.value = gitClonePrefix + input.value;
                input.setAttribute('value', input.value);
            }

            let html = '';
            URLS.cloneSsh.forEach(mirror => {
                const clone = input.cloneNode(true);
                const url = mirror[0] + hrefSplit;
                clone.title = `${url}\n\n${mirror[2].replaceAll('&#10;', '\n')}\n\n提示：点击文字可直接复制`;
                clone.setAttribute('value', gitClonePrefix + url);
                html += `<div style="margin-top:4px;" class="${CONFIG.classes.gitCloneSsh} ${input.parentElement?.className || ''}">${clone.outerHTML}</div>`;
            });

            input.parentElement?.insertAdjacentHTML('afterend', html);

            const parent = input.parentElement?.parentElement;
            if (parent && !parent.classList.contains(CONFIG.classes.gitClonePanel)) {
                parent.classList.add(CONFIG.classes.gitClonePanel);
                parent.addEventListener('click', (e) => {
                    if (e.target.tagName === 'INPUT') {
                        GM_setClipboard(e.target.value);
                    }
                });
            }
        } catch (error) {
            utils.error('添加 Git Clone SSH 加速失败:', error);
        }
    }

    // ============================================
    // Raw 文件加速
    // ============================================
    function addRawFile() {
        try {
            const button = document.querySelector(CONFIG.selectors.rawButton);
            if (!button) return;

            // React 水合会重建代码页头部，按钮后面已经是注入的按钮时无需重复处理
            if (button.nextElementSibling?.classList.contains(CONFIG.classes.rawFile)) return;

            const href = location.href.replace(`https://${location.host}`, '');
            const href2 = href.replace('/blob/', '/');
            let html = '';

            for (let i = 1; i < URLS.raw.length; i++) {
                const mirror = URLS.raw[i];
                const isGhMirror = mirror[0].includes('/gh') && mirror[0].indexOf('/gh') + 3 === mirror[0].length && !mirror[0].includes('cdn.staticaly.com');
                const url = isGhMirror ? mirror[0] + href.replace('/blob/', '@') : mirror[0] + href2;

                html += `<a href="${url}" title="${mirror[2]}\n\n提示：如果想要直接下载，可使用 [Alt + 左键] 点击加速按钮或 [右键 - 另存为...]" target="_blank" role="button" rel="noreferrer noopener nofollow" data-size="small" data-variant="default" class="${button.className} ${CONFIG.classes.rawFile}" style="border-radius:0;margin-left:-1px;">${mirror[1].replace(/ \d/, '')}</a>`;
            }

            document.querySelectorAll(`.${CONFIG.classes.rawFile}`).forEach(el => el.remove());
            button.insertAdjacentHTML('afterend', html);
        } catch (error) {
            utils.error('添加 Raw 文件加速按钮失败:', error);
        }
    }

    // ============================================
    // Raw 单文件快捷下载
    // ============================================
    const mouseHandlers = {
        over(evt) {
            const elem = evt.currentTarget;
            utils.toggleVisibility('.fileDownLink', 'svg.octicon.octicon-file, svg.color-fg-muted', elem);
        },
        out(evt) {
            const elem = evt.currentTarget;
            utils.toggleVisibility('svg.octicon.octicon-file, svg.color-fg-muted', '.fileDownLink', elem);
        }
    };

    function addRawDownLink() {
        try {
            if (!GM_getValue(CONFIG.storageKeys.rawDownLink)) return;

            const files = document.querySelectorAll(CONFIG.selectors.fileRow);
            if (files.length === 0 || location.pathname.includes('/tags')) return;

            files.forEach(fileEl => {
                const tr = fileEl.parentNode?.parentNode;
                // tr 是图标所在单元格，该行已注入过就跳过（水合重建出来的行会被重新补齐）
                if (!tr || tr.querySelector(`.${CONFIG.classes.fileDownLink}`)) return;

                const link = tr.querySelector('[role="rowheader"] > .css-truncate.css-truncate-target.d-block.width-fit > a, .react-directory-truncate>a');
                if (!link) return;

                const name = link.innerText;
                const href = link.getAttribute('href');
                if (!href) return;

                // 使用第一个加速源（Global）
                const mirror = URLS.raw[1];

                const isGhMirror = mirror[0].includes('/gh') && mirror[0].indexOf('/gh') + 3 === mirror[0].length && !mirror[0].includes('cdn.staticaly.com');
                const url = isGhMirror ? mirror[0] + href.replace('/blob/', '@') : mirror[0] + href.replace('/blob/', '/');

                fileEl.insertAdjacentHTML('afterend', `<a href="${url}" download="${name}" target="_blank" rel="noreferrer noopener nofollow" class="${CONFIG.classes.fileDownLink}" style="display:none;" title="「${mirror[1]}」\n\n[Alt + 左键点击] 或 [右键 - 另存为...] 下载文件。注意：鼠标点击 [☁] 图标，而不是左侧的文件名！\n\n${mirror[2]}">${ICONS[0]}</a>`);

                tr.onmouseover = mouseHandlers.over;
                tr.onmouseout = mouseHandlers.out;
            });
        } catch (error) {
            utils.error('添加 Raw 单文件快捷下载失败:', error);
        }
    }

    function delRawDownLink() {
        try {
            if (!GM_getValue(CONFIG.storageKeys.rawDownLink)) return;
            document.querySelectorAll(`.${CONFIG.classes.fileDownLink}`).forEach(el => el.remove());
        } catch (error) {
            utils.error('移除 Raw 单文件快捷下载失败:', error);
        }
    }

    function addRawDownLinkEvent() {
        try {
            if (!GM_getValue(CONFIG.storageKeys.rawDownLink)) return;

            const files = document.querySelectorAll(CONFIG.selectors.fileRow);
            if (files.length === 0) return;
            if (document.querySelectorAll(`.${CONFIG.classes.fileDownLink}`).length === 0) return;

            files.forEach(fileEl => {
                const tr = fileEl.parentNode?.parentNode;
                if (tr) {
                    tr.onmouseover = mouseHandlers.over;
                    tr.onmouseout = mouseHandlers.out;
                }
            });
        } catch (error) {
            utils.error('添加 Raw 下载事件失败:', error);
        }
    }

    // ============================================
    // DOM 观察器
    // ============================================
    function handleMutations(mutations) {
        try {
            clearTimeout(state.debounceTimer);
            state.debounceTimer = setTimeout(() => {
                mutations.forEach(mutation => {
                    mutation.addedNodes.forEach(node => {
                        if (node.nodeType !== 1) return;

                        if (location.pathname.includes('/releases') && node.tagName === 'DIV' && node.dataset.viewComponent === 'true' && node.classList?.[0] === 'Box') {
                            addRelease();
                        // 项目首页：新版标题组件 / 旧版容器 / 概览 React 片段，任一存在即可
                        } else if (document.querySelector('#repo-title-component, #repository-container-header, react-partial[partial-name=repos-overview]')) {
                            if (node.tagName === 'DIV' && node.parentElement?.id === '__primerPortalRoot__') {
                                addDownloadZip(node);
                                addGitClone(node);
                                addGitCloneSsh(node);
                            // 排除脚本自己注入的镜像输入框容器（它复制了原容器的 class，会被误判成标签页面板）
                            } else if (node.tagName === 'DIV' && !node.classList.contains(CONFIG.classes.gitClone) && !node.classList.contains(CONFIG.classes.gitCloneSsh)
                                && (node.className?.includes('LocalTab-module__') || node.className?.includes('Box-sc-') || node.querySelector('input[value^="https:"], input[value^="git@"]'))) {
                                if (node.querySelector('input[value^="https:"]')) {
                                    clearGitClone(`.${CONFIG.classes.gitCloneSsh}`);
                                    addGitClone(node);
                                } else if (node.querySelector('input[value^="git@"]')) {
                                    clearGitClone(`.${CONFIG.classes.gitClone}`);
                                    addGitCloneSsh(node);
                                } else if (node.querySelector('input[value^="gh "]')) {
                                    clearGitClone(`.${CONFIG.classes.gitClone}, .${CONFIG.classes.gitCloneSsh}`);
                                }
                            }
                        }
                    });
                });

                // GitHub 的文件列表、代码页头部由 React 水合渲染，早于水合注入的节点会被整体重建移除，这里兜底补回
                addRawFile();
                addRawDownLink();
            }, CONFIG.timeouts.debounce);
        } catch (error) {
            utils.error('处理 DOM 变化失败:', error);
        }
    }

    function initObserver() {
        try {
            state.observer = new MutationObserver(handleMutations);
            state.observer.observe(document.body, { childList: true, subtree: true });
        } catch (error) {
            utils.error('初始化 DOM 观察器失败:', error);
        }
    }

    // ============================================
    // URL 变化监听
    // ============================================
    function addUrlChangeEvent() {
        window.addEventListener('urlchange', () => {
            colorMode();
            if (location.pathname.includes('/releases')) addRelease();
            addRawFile();
            addRawDownLink();
            addRawDownLinkEvent();
        });
    }

    // ============================================
    // 初始化
    // ============================================
    function init() {
        try {
            utils.log('脚本启动');

            initConfig();
            injectStyles();
            colorMode();
            registerMenuCommand();
            initObserver();

            // 直接执行
            addRawFile();
            addRawDownLink();
            addRelease();

            // GitHub 支持 urlchange 事件
            if (window.onurlchange === null) {
                addUrlChangeEvent();
            }

            utils.log('脚本初始化完成');
        } catch (error) {
            utils.error('脚本初始化失败:', error);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
