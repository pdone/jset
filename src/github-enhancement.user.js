// ==UserScript==
// @name         Github Enhancement
// @name:zh-CN   Github 增强
// @namespace    http://tampermonkey.net/
// @version      0.0.5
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
            releaseBtnAfterName: 'menu_releaseBtnAfterName',
            mirrorGhProxyOrg: 'mirror_ghproxyOrg',
            mirrorGhProxyNet: 'mirror_ghproxyNet',
            mirrorGhFast: 'mirror_ghfast'
        },
        defaults: {
            rawDownLink: true,
            gitClone: true,
            releaseBtnAfterName: false,
            mirrorGhProxyOrg: true,
            mirrorGhProxyNet: false,
            mirrorGhFast: false
        },
        timeouts: {
            debounce: 100,
            maxWait: 300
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

    // 运营商 -> 设置字段
    const OPERATOR_FIELDS = {
        'gh-proxy.org': 'mirrorGhProxyOrg',
        'ghproxy.net': 'mirrorGhProxyNet',
        'ghfast.top': 'mirrorGhFast'
    };

    // 统一源目录：按数组顺序渲染，gh-proxy.org 的节点在前，备用运营商追加在后
    const SOURCES = [
        { operator: 'gh-proxy.org', label: 'Global', github: 'https://gh-proxy.org/https://github.com', raw: 'https://gh-proxy.org/https://raw.githubusercontent.com', note: '[Cloudflare (v4)] - 主站加速，全球高速分发，由 [gh-proxy.com] 提供' },
        { operator: 'gh-proxy.org', label: 'IPv4', github: 'https://v4.gh-proxy.org/https://github.com', raw: 'https://v4.gh-proxy.org/https://raw.githubusercontent.com', note: '[Cloudflare (v4) 优选] - 优选加速服务器，仅支持 IPv4 网络智能解析，由 [gh-proxy.com] 提供' },
        { operator: 'gh-proxy.org', label: 'IPv6', github: 'https://v6.gh-proxy.org/https://github.com', raw: 'https://v6.gh-proxy.org/https://raw.githubusercontent.com', note: '[Cloudflare (v4/v6) 优选] - 优选加速服务器，支持 IPv6/IPv4 网络智能解析，由 [gh-proxy.com] 提供' },
        { operator: 'gh-proxy.org', label: 'CDN', github: 'https://cdn.gh-proxy.org/https://github.com', raw: 'https://cdn.gh-proxy.org/https://raw.githubusercontent.com', note: '[Fastly (v4)] - Fastly CDN 节点加速，该公益加速源由 [gh-proxy.com] 提供' },
        { operator: 'gh-proxy.org', label: 'AxisNow', github: 'https://axisnow.gh-proxy.org/https://github.com', raw: 'https://axisnow.gh-proxy.org/https://raw.githubusercontent.com', note: '[AxisNow (v4)] - axisnow 三网优选节点，仅支持 IPv4 网络，该公益加速源由 [gh-proxy.com] 提供' },
        { operator: 'ghproxy.net', label: 'ghproxy.net', github: 'https://ghproxy.net/https://github.com', raw: 'https://ghproxy.net/https://raw.githubusercontent.com', note: '[ghproxy.net] - 独立公益加速源（备用源）' },
        { operator: 'ghfast.top', label: 'ghfast.top', github: 'https://ghfast.top/https://github.com', raw: 'https://ghfast.top/https://raw.githubusercontent.com', note: '[ghfast.top] - 独立公益加速源（备用源）' }
    ];

    const CLONE_SSH = [
        ['ssh://git@ssh.github.com:443/', 'Github', '[Github] - Github 官方提供的 443 端口的 SSH（依然是 SSH 协议），适用于限制访问 22 端口的网络环境'],
    ];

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
        menuMirrorGhProxyOrgId: null,
        menuMirrorGhProxyNetId: null,
        menuMirrorGhFastId: null,
        menuFeedBackId: null,
        observer: null,
        debounceTimer: null,
        maxWaitTimer: null,
        pendingSince: 0,
        pendingRelevant: false
    };

    // 启动时读取一次，DOM 热路径不再访问存储
    const settings = {
        rawDownLink: true,
        gitClone: true,
        releaseBtnAfterName: false,
        mirrorGhProxyOrg: true,
        mirrorGhProxyNet: false,
        mirrorGhFast: false
    };

    // 页面能力标记：仓库根同时属于 fileList 与 repo
    const page = {
        kind: 'other',
        releases: false,
        fileList: false,
        blob: false,
        repoHome: false,
        repo: false
    };

    // GitHub 一级路径中不是「仓库所有者」的保留段
    const RESERVED_ROOTS = new Set([
        'settings', 'notifications', 'orgs', 'users', 'topics', 'sponsors', 'marketplace',
        'collections', 'explore', 'search', 'new', 'login', 'join', 'pricing', 'codespaces',
        'dashboard', 'account', 'apps', 'features', 'enterprise', 'about', 'security', 'site',
        'readme', 'trending', 'events'
    ]);

    // ============================================
    // 初始化配置
    // ============================================
    function initConfig() {
        try {
            Object.entries(CONFIG.storageKeys).forEach(([field, key]) => {
                if (GM_getValue(key) == null) {
                    GM_setValue(key, CONFIG.defaults[field]);
                }
            });
        } catch (error) {
            utils.error('初始化配置失败:', error);
        }
    }

    function loadSettings() {
        try {
            Object.entries(CONFIG.storageKeys).forEach(([field, key]) => {
                settings[field] = GM_getValue(key) === true;
            });
        } catch (error) {
            utils.error('读取配置失败:', error);
        }
    }

    // ============================================
    // 菜单命令
    // ============================================
    function registerMenuCommand() {
        try {
            if (state.menuFeedBackId) {
                [state.menuRawDownLinkId, state.menuGitCloneId, state.menuReleaseBtnAfterNameId,
                    state.menuMirrorGhProxyOrgId, state.menuMirrorGhProxyNetId, state.menuMirrorGhFastId, state.menuFeedBackId]
                    .forEach(id => id && GM_unregisterMenuCommand(id));
            }

            state.menuRawDownLinkId = GM_registerMenuCommand(
                `${settings.rawDownLink ? '✅' : '❌'} 项目列表单文件快捷下载 (☁)`,
                () => toggleFeature('rawDownLink', '项目列表单文件快捷下载 (☁)')
            );

            state.menuGitCloneId = GM_registerMenuCommand(
                `${settings.gitClone ? '✅' : '❌'} 添加 git clone 命令`,
                () => toggleFeature('gitClone', '添加 git clone 命令')
            );

            state.menuReleaseBtnAfterNameId = GM_registerMenuCommand(
                `${settings.releaseBtnAfterName ? '✅' : '❌'} 加速按钮显示在包名后 (Release)`,
                () => toggleFeature('releaseBtnAfterName', '加速按钮显示在包名后 (Release)')
            );

            state.menuMirrorGhProxyOrgId = GM_registerMenuCommand(
                `${settings.mirrorGhProxyOrg ? '✅' : '❌'} 加速源: gh-proxy.org（5 节点）`,
                () => toggleFeature('mirrorGhProxyOrg', '加速源: gh-proxy.org（5 节点）')
            );

            state.menuMirrorGhProxyNetId = GM_registerMenuCommand(
                `${settings.mirrorGhProxyNet ? '✅' : '❌'} 加速源: ghproxy.net`,
                () => toggleFeature('mirrorGhProxyNet', '加速源: ghproxy.net')
            );

            state.menuMirrorGhFastId = GM_registerMenuCommand(
                `${settings.mirrorGhFast ? '✅' : '❌'} 加速源: ghfast.top`,
                () => toggleFeature('mirrorGhFast', '加速源: ghfast.top')
            );

            state.menuFeedBackId = GM_registerMenuCommand('💬 反馈 & 建议', () => {
                window.GM_openInTab('https://github.com/pdone/jset/issues', { active: true, insert: true, setParent: true });
            });
        } catch (error) {
            utils.error('注册菜单命令失败:', error);
        }
    }

    function toggleFeature(field, name) {
        try {
            const newValue = !settings[field];
            settings[field] = newValue;
            GM_setValue(CONFIG.storageKeys[field], newValue);

            const mirrorsChanged = field.startsWith('mirror');
            if (field === 'releaseBtnAfterName' || mirrorsChanged) {
                refreshInjectedViews(field);
            }

            let text;
            if (field === 'releaseBtnAfterName') {
                text = `已${newValue ? '开启' : '关闭'} [${name}]\n当前页 Release 按钮已更新`;
            } else if (mirrorsChanged) {
                text = `已${newValue ? '开启' : '关闭'} [${name}]\n当前页 Release / Raw / ☁ 已更新；Clone 与 ZIP 弹窗需刷新后生效`;
            } else {
                text = `已${newValue ? '开启' : '关闭'} [${name}]\n（点击刷新网页后生效）`;
            }

            GM_notification({
                text,
                timeout: 3500,
                onclick: () => location.reload()
            });
            registerMenuCommand();
        } catch (error) {
            utils.error(`切换功能 ${field} 失败:`, error);
        }
    }

    // 开关切换后只重建当前页能就地更新的入口，Clone / ZIP 留待刷新或重新打开
    function refreshInjectedViews(field) {
        try {
            if (page.releases) {
                document.querySelectorAll(`.${CONFIG.classes.releaseSpeed}`).forEach(el => el.remove());
                addRelease();
            }

            if (field.startsWith('mirror')) {
                if (page.fileList) {
                    document.querySelectorAll(`.${CONFIG.classes.fileDownLink}`).forEach(el => el.remove());
                    addRawDownLink();
                }
                if (page.blob) {
                    document.querySelectorAll(`.${CONFIG.classes.rawFile}`).forEach(el => el.remove());
                    addRawFile();
                }
            }
        } catch (error) {
            utils.error('刷新当前页加速按钮失败:', error);
        }
    }

    // ============================================
    // 加速源与页面类型
    // ============================================
    function isSourceEnabled(source) {
        return settings[OPERATOR_FIELDS[source.operator]] === true;
    }

    function getEnabledSources() {
        return SOURCES.filter(isSourceEnabled);
    }

    function updatePageState() {
        const parts = location.pathname.split('/').filter(Boolean);
        const reserved = RESERVED_ROOTS.has(parts[0]);

        page.releases = !reserved && location.pathname.includes('/releases');
        page.blob = !reserved && location.pathname.includes('/blob/');
        page.repoHome = !reserved && parts.length === 2;
        page.fileList = page.repoHome || (!reserved && parts.length >= 3 && parts[2] === 'tree');
        page.repo = page.repoHome || page.fileList || page.blob;

        if (page.releases) page.kind = 'releases';
        else if (page.blob) page.kind = 'blob';
        else if (page.repoHome) page.kind = 'repoHome';
        else if (page.fileList) page.kind = 'fileList';
        else page.kind = 'other';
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
                @media (max-width: 755px) {
                    .GE-RS a { padding: 0 3px; }
                }
                @media (max-width: 360px) {
                    .GE-RS a { padding: 0 2px; font-size: 10px; }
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

            const sources = getEnabledSources();
            if (sources.length === 0) return;
            // 加速按钮位置：关闭（默认）显示在行末尾，开启则紧跟包名之后
            const btnAfterName = settings.releaseBtnAfterName;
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

                    sources.forEach(source => {
                        const url = source.github + hrefParts[1];
                        html += `<a class="btn" href="${url}" target="_blank" title="${source.note}" rel="noreferrer noopener nofollow">${source.label}</a>`;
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

            const sources = getEnabledSources();
            if (sources.length === 0) return;
            let resultHtml = '';

            sources.forEach(source => {
                const clone = html.cloneNode(true);
                const link = clone.querySelector('a[href$=".zip"]');
                const span = clone.querySelector('span[id]');

                if (!link) return;

                link.href = source.github + zipUrl;
                link.setAttribute('title', source.note.replaceAll('&#10;', '\n'));
                link.setAttribute('target', '_blank');
                link.setAttribute('rel', 'noreferrer noopener nofollow');
                if (span) span.textContent = 'Download ZIP ' + source.label;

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
            if (settings.gitClone) {
                gitClonePrefix = 'git clone ';
                input.value = gitClonePrefix + input.value;
                input.setAttribute('value', input.value);
            }

            const sources = getEnabledSources();
            let html = '';
            sources.forEach(source => {
                const clone = input.cloneNode(true);
                const url = source.github + hrefSplit;

                clone.title = `${url}\n\n${source.note.replaceAll('&#10;', '\n')}\n\n提示：点击文字可直接复制`;
                clone.setAttribute('value', gitClonePrefix + url);
                html += `<div style="margin-top:4px;" class="${CONFIG.classes.gitClone} ${input.parentElement?.className || ''}">${clone.outerHTML}</div>`;
            });

            if (html) input.parentElement?.insertAdjacentHTML('afterend', html);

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
            if (settings.gitClone) {
                gitClonePrefix = 'git clone ';
                input.value = gitClonePrefix + input.value;
                input.setAttribute('value', input.value);
            }

            let html = '';
            CLONE_SSH.forEach(mirror => {
                const clone = input.cloneNode(true);
                const url = mirror[0] + hrefSplit;
                clone.title = `${url}\n\n${mirror[2].replaceAll('&#10;', '\n')}\n\n提示：点击文字可直接复制`;
                clone.setAttribute('value', gitClonePrefix + url);
                html += `<div style="margin-top:4px;" class="${CONFIG.classes.gitCloneSsh} ${input.parentElement?.className || ''}">${clone.outerHTML}</div>`;
            });

            if (html) input.parentElement?.insertAdjacentHTML('afterend', html);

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

            const href = location.href.replace(`https://${location.host}`, '').replace('/blob/', '/');
            const sources = getEnabledSources();
            let html = '';

            sources.forEach(source => {
                const url = source.raw + href;
                const note = `${source.note} - 缓存：有`;

                html += `<a href="${url}" title="${note}\n\n提示：如果想要直接下载，可使用 [Alt + 左键] 点击加速按钮或 [右键 - 另存为...]" target="_blank" role="button" rel="noreferrer noopener nofollow" data-size="small" data-variant="default" class="${button.className} ${CONFIG.classes.rawFile}" style="border-radius:0;margin-left:-1px;">${source.label}</a>`;
            });

            document.querySelectorAll(`.${CONFIG.classes.rawFile}`).forEach(el => el.remove());
            if (html) button.insertAdjacentHTML('afterend', html);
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
            if (!settings.rawDownLink) return;

            const files = document.querySelectorAll(CONFIG.selectors.fileRow);
            if (files.length === 0 || location.pathname.includes('/tags')) return;

            // ☁ 使用第一个已启用运营商的 Raw 前缀
            const source = getEnabledSources()[0];
            if (!source) return;

            files.forEach(fileEl => {
                const tr = fileEl.parentNode?.parentNode;
                // tr 是图标所在单元格，该行已注入过就跳过（水合重建出来的行会被重新补齐）
                if (!tr || tr.querySelector(`.${CONFIG.classes.fileDownLink}`)) return;

                const link = tr.querySelector('[role="rowheader"] > .css-truncate.css-truncate-target.d-block.width-fit > a, .react-directory-truncate>a');
                if (!link) return;

                const name = link.innerText;
                const href = link.getAttribute('href');
                if (!href) return;

                const url = source.raw + href.replace('/blob/', '/');

                fileEl.insertAdjacentHTML('afterend', `<a href="${url}" download="${name}" target="_blank" rel="noreferrer noopener nofollow" class="${CONFIG.classes.fileDownLink}" style="display:none;" title="「${source.label}」\n\n[Alt + 左键点击] 或 [右键 - 另存为...] 下载文件。注意：鼠标点击 [☁] 图标，而不是左侧的文件名！\n\n${source.note} - 缓存：有">${ICONS[0]}</a>`);

                tr.onmouseover = mouseHandlers.over;
                tr.onmouseout = mouseHandlers.out;
            });
        } catch (error) {
            utils.error('添加 Raw 单文件快捷下载失败:', error);
        }
    }

    // ============================================
    // DOM 观察器
    // ============================================
    function nodeTouches(node, selector) {
        if (node.matches?.(selector)) return true;
        if (node.querySelector?.(selector)) return true;
        return !!node.closest?.(selector);
    }

    // 只把当前页目标容器内的突变当作相关突变，避免无关页面触发重扫
    function isRelevantMutation(node) {
        if (page.releases && nodeTouches(node, '.Box-footer')) return true;
        if (page.fileList && (nodeTouches(node, CONFIG.selectors.fileRow) || nodeTouches(node, '[role="rowheader"] a'))) return true;
        if (page.blob && nodeTouches(node, CONFIG.selectors.rawButton)) return true;
        return false;
    }

    // 仓库页的 Clone / ZIP 弹窗按新增节点就地处理，查询限定在节点子树内
    function handleRepoNode(node) {
        if (!page.repo || node.tagName !== 'DIV') return;

        if (node.parentElement?.id === '__primerPortalRoot__') {
            addDownloadZip(node);
            addGitClone(node);
            addGitCloneSsh(node);
        // 排除脚本自己注入的镜像输入框容器（它复制了原容器的 class，会被误判成标签页面板）
        } else if (!node.classList.contains(CONFIG.classes.gitClone) && !node.classList.contains(CONFIG.classes.gitCloneSsh)
            && (node.className?.includes('LocalTab-module__') || node.className?.includes('Box-sc-')
                || node.querySelector('input[value^="https:"], input[value^="git@"]'))) {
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

    function scheduleFlush() {
        const now = Date.now();
        if (!state.pendingSince) state.pendingSince = now;
        state.pendingRelevant = true;

        clearTimeout(state.debounceTimer);
        state.debounceTimer = setTimeout(flushPendingInjections, CONFIG.timeouts.debounce);

        // 持续突变时防抖会被不断重置，最大等待保证兜底仍会执行
        if (!state.maxWaitTimer) {
            const delay = Math.max(0, CONFIG.timeouts.maxWait - (now - state.pendingSince));
            state.maxWaitTimer = setTimeout(flushPendingInjections, delay);
        }
    }

    function flushPendingInjections() {
        clearTimeout(state.debounceTimer);
        clearTimeout(state.maxWaitTimer);
        state.debounceTimer = null;
        state.maxWaitTimer = null;
        state.pendingSince = 0;

        if (!state.pendingRelevant) return;
        state.pendingRelevant = false;

        if (page.releases) addRelease();
        if (page.fileList) addRawDownLink();
        if (page.blob) addRawFile();
    }

    function handleMutations(mutations) {
        try {
            let relevant = false;

            mutations.forEach(mutation => {
                mutation.addedNodes.forEach(node => {
                    if (node.nodeType !== 1) return;

                    handleRepoNode(node);
                    if (!relevant && isRelevantMutation(node)) relevant = true;
                });
            });

            if (relevant) scheduleFlush();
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
    function refreshPage() {
        updatePageState();
        colorMode();

        if (page.releases) addRelease();
        if (page.fileList) addRawDownLink();
        if (page.blob) addRawFile();
    }

    function addUrlChangeEvent() {
        window.addEventListener('urlchange', () => {
            refreshPage();
        });
    }

    // ============================================
    // 初始化
    // ============================================
    function init() {
        try {
            utils.log('脚本启动');

            initConfig();
            loadSettings();
            updatePageState();
            injectStyles();
            colorMode();
            registerMenuCommand();
            initObserver();

            // 只执行当前页面类型相关的注入
            if (page.releases) addRelease();
            if (page.fileList) addRawDownLink();
            if (page.blob) addRawFile();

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
