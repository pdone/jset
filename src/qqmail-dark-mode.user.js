// ==UserScript==
// @name         QQ邮箱深色模式
// @name:en      QQ Mail Dark Mode
// @namespace    http://tampermonkey.net/
// @version      0.0.8
// @description  为 QQ 邮箱网页版提供深色模式：页内外观面板统一管理模式、五套样式、字体亮度与邮件内容深色
// @description:en  Dark mode for QQ Mail web with an in-page appearance panel for mode, five presets, text brightness and email content darkening
// @author       pdone
// @supportURL   https://github.com/pdone/jset/issues
// @homepageURL  https://github.com/pdone/jset
// @updateURL    https://raw.githubusercontent.com/pdone/jset/main/src/qqmail-dark-mode.user.js
// @downloadURL  https://raw.githubusercontent.com/pdone/jset/main/src/qqmail-dark-mode.user.js
// @icon         https://res.wx.qq.com/t/webmail/webmail/res/images/qqmail_favicon_96h.8d124a7.png
// @match        https://wx.mail.qq.com/*
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-start
// @noframes
// @license      MIT
// ==/UserScript==

(function () {
    'use strict';

    // @noframes 之外的兜底：iframe 中不执行
    if (window.self !== window.top) return;

    // 配置
    const CONFIG = {
        storageKeys: {
            enabled: 'qqmDarkEnabled',
            mode: 'qqmDarkMode',
            theme: 'qqmDarkTheme',
            brightness: 'qqmTextBrightness',
            emailDark: 'qqmEmailDark'
        },
        defaultEnabled: true,
        defaultMode: 'auto',
        defaultTheme: 'classic',
        defaultBrightness: 0,
        brightnessMin: -30,
        brightnessMax: 70,
        brightnessStep: 1,
        defaultEmailDark: false,
        modes: ['auto', 'dark'],
        themes: ['classic', 'warm', 'ocean', 'oled', 'forest'],
        rootAttribute: 'data-qqm-theme',
        emailAttribute: 'data-qqm-email',
        styleId: 'qqm-dark-style',
        tokenStyleId: 'qqm-dark-tokens',
        panelId: 'qqm-settings-panel',
        panelStyleId: 'qqm-settings-style',
        systemDarkQuery: '(prefers-color-scheme: dark)'
    };

    const MODE_LABELS = {
        auto: '跟随系统',
        dark: '强制深色'
    };

    const MODE_ICONS = {
        auto: '🌓',
        dark: '🌙'
    };

    const THEME_LABELS = {
        classic: '经典暗黑',
        warm: '暖灰护眼',
        ocean: '深海蓝',
        oled: '纯黑 OLED',
        forest: '森林绿'
    };

    // 邮件内容深色：参考 Dark Reader 的逐元素调色思路，不做整体反色
    const EMAIL_DARK_SCHEME = {
        background: { r: 26, g: 32, b: 40, a: 1 },
        foreground: { r: 220, g: 226, b: 234, a: 1 },
        border: { r: 58, g: 64, b: 73, a: 1 },
        paperLuminance: 0.18,
        borderLuminance: 0.55,
        minContrast: 4.5,
        mediaTags: new Set(['IMG', 'VIDEO', 'PICTURE', 'SOURCE', 'CANVAS', 'IFRAME', 'OBJECT', 'EMBED', 'AUDIO', 'SVG']),
        inertTags: new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'TITLE'])
    };

    const EMAIL_PALETTE_ATTRIBUTES = ['style', 'class', 'color', 'bgcolor', 'background'];

    // 每套预设只定义 9 个基色，其余中性令牌由派生函数生成
    const PALETTES = {
        classic: {
            canvas0: '#0F1419',
            canvas1: '#13181D',
            surface: '#1A2028',
            surface2: '#20262E',
            raised: '#262D36',
            stroke: '#3A4049',
            text: '#DCE2EA',
            gradientFrom: '#0F1419',
            gradientTo: '#1A2028',
            compose: '#2A333E'
        },
        warm: {
            canvas0: '#171512',
            canvas1: '#1C1916',
            surface: '#242019',
            surface2: '#2C2721',
            raised: '#332D26',
            stroke: '#4A4137',
            text: '#E1D9CE',
            gradientFrom: '#171512',
            gradientTo: '#242019',
            compose: '#332D26'
        },
        ocean: {
            canvas0: '#0A1120',
            canvas1: '#0F1A2E',
            surface: '#152238',
            surface2: '#1B2C46',
            raised: '#22344F',
            stroke: '#2E4463',
            text: '#D5E1EF',
            gradientFrom: '#0A1120',
            gradientTo: '#152238',
            compose: '#1B2C46'
        },
        oled: {
            canvas0: '#000000',
            canvas1: '#050505',
            surface: '#0A0A0A',
            surface2: '#111111',
            raised: '#1A1A1A',
            stroke: '#2A2A2A',
            text: '#D0D6DE',
            gradientFrom: '#000000',
            gradientTo: '#0A0A0A',
            compose: '#161616'
        },
        forest: {
            canvas0: '#0A1410',
            canvas1: '#0E1B16',
            surface: '#12231C',
            surface2: '#182E25',
            raised: '#1F392D',
            stroke: '#2F5140',
            text: '#D8E4DC',
            gradientFrom: '#0A1410',
            gradientTo: '#12231C',
            compose: '#1B3328'
        }
    };

    // 白色层 / 文字层的透明度阶梯，与 QQ 邮箱官方令牌命名保持一致
    const WHITE_STEPS = [
        ['100', 1], ['090', 0.9], ['080', 0.8], ['070', 0.7],
        ['060', 0.6], ['050', 0.5], ['040', 0.4], ['030', 0.3],
        ['025', 0.25], ['020', 0.2], ['015', 0.15], ['010', 0.1],
        ['007', 0.07], ['005', 0.05], ['003', 0.03]
    ];

    const GRAY_STEPS = [
        ['100', 1], ['090', 0.95], ['080', 0.92], ['070', 0.88],
        ['060', 0.8], ['050', 0.72], ['040', 0.62], ['030', 0.44],
        ['025', 0.25], ['020', 0.2], ['015', 0.15], ['010', 0.1],
        ['007', 0.07], ['005', 0.05], ['003', 0.03]
    ];

    // 内容区纸面固定色，不随预设变化
    const PAPER_BACKGROUND = '#FFFFFF';
    const PAPER_FOREGROUND = '#13181D';

    // 工具函数
    const utils = {
        log(...args) {
            console.log('[QQ邮箱深色模式]', ...args);
        },

        error(...args) {
            console.error('[QQ邮箱深色模式]', ...args);
        },

        hexToRgb(hex) {
            const value = hex.replace('#', '');
            const full = value.length === 3
                ? value.split('').map(char => char + char).join('')
                : value;
            const num = parseInt(full, 16);
            return {
                r: (num >> 16) & 255,
                g: (num >> 8) & 255,
                b: num & 255
            };
        },

        rgba(hex, alpha) {
            const { r, g, b } = utils.hexToRgb(hex);
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        },

        mixHex(hex, targetHex, ratio) {
            const from = utils.hexToRgb(hex);
            const to = utils.hexToRgb(targetHex);
            const channel = (a, b) => Math.round(a + (b - a) * ratio).toString(16).padStart(2, '0');
            return `#${channel(from.r, to.r)}${channel(from.g, to.g)}${channel(from.b, to.b)}`.toUpperCase();
        },

        normalizeChoice(value, allowed, fallback) {
            return allowed.includes(value) ? value : fallback;
        },

        normalizeBrightness(value) {
            if (value === 'soft') return -10;
            if (value === 'normal') return 0;
            if (value === 'bright') return 40;
            const num = Number(value);
            if (!Number.isFinite(num)) return CONFIG.defaultBrightness;
            return Math.min(CONFIG.brightnessMax, Math.max(CONFIG.brightnessMin, Math.round(num)));
        }
    };

    // 配置存储
    const storage = {
        read(key, fallback) {
            try {
                if (typeof GM_getValue !== 'function') return fallback;
                const value = GM_getValue(key, fallback);
                return value == null ? fallback : value;
            } catch (error) {
                utils.error(`读取配置 ${key} 失败:`, error);
                return fallback;
            }
        },

        write(key, value) {
            try {
                if (typeof GM_setValue === 'function') {
                    GM_setValue(key, value);
                }
            } catch (error) {
                utils.error(`保存配置 ${key} 失败:`, error);
            }
        }
    };

    const state = {
        enabled: storage.read(CONFIG.storageKeys.enabled, CONFIG.defaultEnabled) !== false,
        mode: utils.normalizeChoice(
            storage.read(CONFIG.storageKeys.mode, CONFIG.defaultMode),
            CONFIG.modes,
            CONFIG.defaultMode
        ),
        theme: utils.normalizeChoice(
            storage.read(CONFIG.storageKeys.theme, CONFIG.defaultTheme),
            CONFIG.themes,
            CONFIG.defaultTheme
        ),
        brightness: utils.normalizeBrightness(
            storage.read(CONFIG.storageKeys.brightness, CONFIG.defaultBrightness)
        ),
        emailDark: storage.read(CONFIG.storageKeys.emailDark, CONFIG.defaultEmailDark) === true,
        menuIds: []
    };

    // 样式生成
    /**
     * 生成某一透明度阶梯的 CSS 变量声明
     * @param {Array<[string, number]>} steps - 后缀与透明度
     * @param {string} hex - 基色
     * @param {string} prefix - 变量前缀
     * @returns {string}
     */
    function tokenDeclarations(steps, hex, prefix) {
        return steps.map(([suffix, alpha]) =>
            `--${prefix}_${suffix}:${alpha === 1 ? hex : utils.rgba(hex, alpha)};`
        ).join('');
    }

    /**
     * 生成静态样式（令牌之外的结构规则），仅在切换预设时重建
     * @param {object} palette - 预设调色板
     * @returns {string}
     */
    function buildStaticCss(palette) {
        const gate = `html[${CONFIG.rootAttribute}] body.page-color-theme`;
        const p = palette;
        const rules = [
            [".frame-theme-layer-base", `background:linear-gradient(128deg,${p.gradientFrom} 0%,${p.gradientTo} 72.12%) !important`],
            [".frame-sidebar", "--feature-title-color:var(--base_gray_090);--sidebar-divider-color:var(--base_gray_010)"],
            [".frame-sidebar-menu", "--color:var(--base_gray_100);--total-color:var(--base_gray_070);--red-dot-tips-color:var(--base_gray_070);--left-icon-color:var(--base_gray_090);--feature-icon-color:var(--base_gray_100);--lock-icon-color:var(--base_gray_060);--hover-bg:var(--base_gray_010);--active-bg:var(--base_gray_020)"],
            [".frame-sidebar-menu.sidebar-menu-active", "--bg:var(--base_gray_015);--hover-bg:var(--base_gray_020);--active-bg:var(--base_gray_025);--total-color:var(--base_gray_100)"],
            [".frame-sidebar .frame-sidebar-menu-right-btn", "--color:var(--base_gray_090)"],
            [".frame-sidebar-menu-left-btn", "--icon-color:var(--base_gray_080)"],
            [".frame-sidebar-setting-menus", "--back-btn-color:var(--base_gray_100);--back-btn-icon-color:var(--base_gray_080);--group-title-color:var(--base_gray_070)"],
            [".frame-sidebar-compose-btn", `--base-bg:${p.compose};--border-color:${p.stroke};--color:var(--base_gray_100);--icon-color:var(--base_gray_100)`],
            [".frame-sidebar-my-files-menu-icon", "color:var(--base_gray_100)"],
            [".frame-header-setting-btn", "--color:var(--base_gray_080)"],
            [".frame-header-auto-reply-btn", "--bg:var(--base_gray_015);--border-color:var(--base_gray_060);--color:var(--base_gray_100);--icon-color:var(--base_gray_100);--down-icon-color:var(--base_gray_060)"],
            [".xmail-cmp-profile-btn", "--nick-color:var(--base_gray_100);--email-color:var(--base_gray_080)"],
            [".mail-lazy-search-wrap", "--bg:var(--base_gray_015);--search-icon-color:var(--base_gray_080);--placeholder-text-color:var(--base_gray_060)"],
            [".mail-list-page-item .mail-digest", "color:var(--base_gray_050)"],
            [".xmail-ui-checkbox .ui-checkbox-icon-uncheck .ui-checkbox-uncheck-icon", "color:var(--base_gray_060)"],
            [".mail-list-page-reader-tips .empty-tips .tips-title", "color:var(--base_gray_070)"],
            [".mail-list-page-tips .empty-desc", "color:var(--base_gray_060)"],
            [".xmail-ui-icon-loading > svg > path[fill=\"#192636\"]", "fill:var(--base_gray_100)"],
            [".xmail-ui-icon-loading > svg stop[stop-color=\"#192636\"]", "stop-color:var(--base_gray_100)"],
            [".xmail-cmp-vip-streamer", "background:linear-gradient(128deg,var(--bg_gray_web_2),var(--bg_gray_web_3)) !important"],
            [".xmail-cmp-vip-streamer .cmp-streamer-right-notice", "color:var(--base_gray_100) !important;-webkit-text-fill-color:var(--base_gray_100) !important;background-image:none !important"],
            [".xmail-cmp-vip-streamer .cmp-right-btn-disc", "color:var(--base_gray_070) !important"],
            [".xmail-cmp-vip-streamer .cmp-streamer-right-b", "--color:#FFFFFF;--icon-color:#FFFFFF"],
            [".xmail-cmp-vip-streamer .cmp-right-btn-text", "color:#FFFFFF !important;-webkit-text-fill-color:#FFFFFF !important"],
            [".xmail-ui-btn.ui-btn-them-black,.xmail-ui-btn.ui-btn-them-blue,.xmail-ui-btn.ui-btn-them-vip", "--color:#FFFFFF;--icon-color:#FFFFFF"],
            [".xmail-ui-toast .ui-toast-msg,.xmail-cmp-mail-tag .cmp-mail-tag-name,.cmp-mail-tag-del-btn,.mail-list-page-item .mail-tags .more-tag,.mail-detail-remark-bar .remark-save-btn,.mail-list-page-toolbar-data-panel .monthly-item.monthly-item-selected,.xmail-cmp-date-picker-panel .rc-picker-cell-selected .rc-picker-cell-inner", "color:#FFFFFF"],
            [".mail-detail-content", `background-color:${PAPER_BACKGROUND} !important;color:${PAPER_FOREGROUND} !important;color-scheme:light`],
            [".xmail-cmp-editor-content[contenteditable=\"true\"]", `background-color:${PAPER_BACKGROUND} !important;color:${PAPER_FOREGROUND} !important;caret-color:${PAPER_FOREGROUND} !important;color-scheme:light`]
        ];
        return rules.map(([selector, declarations]) =>
            `${selector.split(",").map(part => `${gate} ${part.trim()}`).join(",")}{${declarations}}`
        ).join("");
    }

    /**
     * 生成中性色令牌；亮度变化只需重建此部分
     * @param {object} palette - 预设调色板
     * @param {number} brightness - 字体亮度百分比
     * @returns {string}
     */
    function buildTokenCss(palette, brightness) {
        const gate = `html[${CONFIG.rootAttribute}] body.page-color-theme`;
        const p = palette;
        const brightnessValue = Number(brightness) || 0;
        let textColor = p.text;
        if (brightnessValue < 0) {
            textColor = utils.mixHex(p.text, '#000000', Math.min(0.6, -brightnessValue / 100));
        } else if (brightnessValue > 0) {
            textColor = utils.mixHex(p.text, '#FFFFFF', Math.min(0.85, brightnessValue / 100));
        }

        return `${gate}{color-scheme:dark;` +
            tokenDeclarations(WHITE_STEPS, p.surface, 'base_white') +
            tokenDeclarations(GRAY_STEPS, textColor, 'base_gray') +
            `--base_black:${textColor};--bg_white_web:${p.surface};--bg_white_web_alpha_090:${utils.rgba(p.surface, 0.9)};` +
            `--bg_gray_web_0:${p.canvas0};--bg_gray_web_1:${p.canvas1};--bg_gray_web_2:${p.surface};--bg_gray_web_3:${p.surface2};` +
            `--bg_segmented_control_option_selected:${p.raised};--bg_panel_blur_stroke:${p.stroke};` +
            `--bg_switch_grabber:${textColor};--bg_invoiceCard_unselected_hover:${p.surface2};` +
            '--shadow_1:0 2px 3px 0 rgba(0,0,0,0.35);' +
            `--color-scroll-bar-bg:${utils.rgba(textColor, 0.28)};` +
            `--color-scroll-bar-hover-bg:${utils.rgba(textColor, 0.5)};` +
            `--color-scroll-bar-active-bg:${utils.rgba(textColor, 0.62)};}`;
    }

    /**
     * 确保样式表存在
     * @returns {HTMLStyleElement}
     */
    function ensureStyleElement(id) {
        let style = document.getElementById(id);
        if (!style) {
            style = document.createElement('style');
            style.id = id;
            (document.head || document.documentElement).appendChild(style);
        }
        return style;
    }

    /**
     * 重建样式：令牌块始终更新，静态规则仅在切换预设时更新
     * @param {boolean} themeChanged - 预设是否变化
     */
    function renderStyle(themeChanged = true) {
        ensureStyleElement(CONFIG.tokenStyleId).textContent = buildTokenCss(PALETTES[state.theme], state.brightness);
        if (themeChanged || !document.getElementById(CONFIG.styleId)) {
            ensureStyleElement(CONFIG.styleId).textContent = buildStaticCss(PALETTES[state.theme]);
        }
    }

    // 模式解析
    function systemPrefersDark() {
        try {
            return window.matchMedia(CONFIG.systemDarkQuery).matches;
        } catch (error) {
            return false;
        }
    }

    function isDarkActive() {
        return state.mode === 'dark' || (state.mode === 'auto' && systemPrefersDark());
    }

    /**
     * 根据模式解析结果设置或移除根属性
     */
    function applyMode() {
        const root = document.documentElement;
        if (state.enabled && isDarkActive()) {
            root.setAttribute(CONFIG.rootAttribute, state.theme);
        } else {
            root.removeAttribute(CONFIG.rootAttribute);
        }
        applyEmailDarkState();
    }

    // 邮件内容深色（逐元素调色）
    let emailObserver = null;
    let emailSyncTimer = null;
    let observedEmailRoots = [];
    let emailEngineActive = false;
    const emailTracked = new Map();

    function parseEmailColor(value) {
        const text = String(value || '').trim().toLowerCase();
        if (!text || text === 'transparent') return null;
        if (text === 'white') return { r: 255, g: 255, b: 255, a: 1 };
        if (text === 'black') return { r: 0, g: 0, b: 0, a: 1 };
        if (text.startsWith('#')) {
            const hex = text.slice(1);
            if (![3, 4, 6, 8].includes(hex.length)) return null;
            const full = hex.length <= 4 ? [...hex].map(ch => ch + ch).join('') : hex;
            const num = parseInt(full, 16);
            if (Number.isNaN(num)) return null;
            return {
                r: (num >> 16) & 255,
                g: (num >> 8) & 255,
                b: num & 255,
                a: full.length === 8 ? (num & 255) / 255 : 1
            };
        }
        if (!text.startsWith('rgb')) return null;
        const open = text.indexOf('(');
        const close = text.lastIndexOf(')');
        if (open < 0 || close <= open) return null;
        const parts = text.slice(open + 1, close).replace('/', ' ').split(/[\s,]+/).filter(Boolean);
        if (parts.length < 3) return null;
        const channel = (part) => {
            const num = parseFloat(part);
            if (Number.isNaN(num)) return null;
            return Math.round(Math.min(255, Math.max(0, part.endsWith('%') ? num * 2.55 : num)));
        };
        const r = channel(parts[0]);
        const g = channel(parts[1]);
        const b = channel(parts[2]);
        let a = 1;
        if (parts.length >= 4) {
            const parsed = parseFloat(parts[3]);
            a = Number.isNaN(parsed) ? 1 : Math.min(1, Math.max(0, parts[3].endsWith('%') ? parsed / 100 : parsed));
        }
        if (r === null || g === null || b === null) return null;
        return { r, g, b, a };
    }

    function emailColorToCss(color) {
        if (color.a < 0.999) {
            return `rgba(${color.r}, ${color.g}, ${color.b}, ${Math.round(color.a * 1000) / 1000})`;
        }
        return `rgb(${color.r}, ${color.g}, ${color.b})`;
    }

    function emailChannelLuminance(channel) {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    }

    function emailLuminance(color) {
        return 0.2126 * emailChannelLuminance(color.r) + 0.7152 * emailChannelLuminance(color.g) + 0.0722 * emailChannelLuminance(color.b);
    }

    function emailContrast(first, second) {
        const a = emailLuminance(first);
        const b = emailLuminance(second);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    }

    function emailComposite(foreground, background) {
        const alpha = foreground.a;
        return {
            r: foreground.r * alpha + background.r * (1 - alpha),
            g: foreground.g * alpha + background.g * (1 - alpha),
            b: foreground.b * alpha + background.b * (1 - alpha),
            a: 1
        };
    }

    function emailRgbToHsl(color) {
        const r = color.r / 255;
        const g = color.g / 255;
        const b = color.b / 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const lightness = (max + min) / 2;
        if (max === min) return [0, 0, lightness];
        const delta = max - min;
        const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
        let hue = 0;
        if (max === r) hue = (g - b) / delta + (g < b ? 6 : 0);
        else if (max === g) hue = (b - r) / delta + 2;
        else hue = (r - g) / delta + 4;
        return [hue / 6, saturation, lightness];
    }

    function emailHueToChannel(first, second, hue) {
        let value = hue;
        if (value < 0) value += 1;
        if (value > 1) value -= 1;
        if (value < 1 / 6) return first + (second - first) * 6 * value;
        if (value < 1 / 2) return second;
        if (value < 2 / 3) return first + (second - first) * (2 / 3 - value) * 6;
        return first;
    }

    function emailHslToRgb(hue, saturation, lightness, alpha) {
        if (saturation === 0) {
            const channel = Math.round(lightness * 255);
            return { r: channel, g: channel, b: channel, a: alpha };
        }
        const second = lightness < 0.5 ? lightness * (1 + saturation) : lightness + saturation - lightness * saturation;
        const first = 2 * lightness - second;
        return {
            r: Math.round(emailHueToChannel(first, second, hue + 1 / 3) * 255),
            g: Math.round(emailHueToChannel(first, second, hue) * 255),
            b: Math.round(emailHueToChannel(first, second, hue - 1 / 3) * 255),
            a: alpha
        };
    }

    function mapEmailBackground(color) {
        if (color.a === 0 || emailLuminance(color) < EMAIL_DARK_SCHEME.paperLuminance) return null;
        const [hue, saturation] = emailRgbToHsl(color);
        if (saturation < 0.08) return { ...EMAIL_DARK_SCHEME.background, a: color.a };
        return emailHslToRgb(hue, Math.min(saturation, 0.45), 0.13, color.a);
    }

    function mapEmailForeground(color, background) {
        if (color.a === 0) return null;
        if (emailContrast(emailComposite(color, background), background) >= EMAIL_DARK_SCHEME.minContrast) return null;
        const [hue, saturation] = emailRgbToHsl(color);
        const candidate = saturation < 0.18
            ? { ...EMAIL_DARK_SCHEME.foreground, a: 1 }
            : emailHslToRgb(hue, Math.min(saturation, 0.8), 0.72, 1);
        if (emailContrast(emailComposite(candidate, background), background) >= EMAIL_DARK_SCHEME.minContrast) return candidate;
        const white = { r: 255, g: 255, b: 255, a: 1 };
        if (emailContrast(white, background) >= EMAIL_DARK_SCHEME.minContrast) return white;
        return { r: 0, g: 0, b: 0, a: 1 };
    }

    function mapEmailBorder(color) {
        if (color.a === 0 || emailLuminance(color) < EMAIL_DARK_SCHEME.borderLuminance) return null;
        return { ...EMAIL_DARK_SCHEME.border, a: color.a };
    }

    function setEmailStyle(element, property, value) {
        const savedMap = emailTracked.get(element) || new Map();
        const saved = savedMap.get(property) || {
            value: element.style.getPropertyValue(property),
            priority: element.style.getPropertyPriority(property)
        };
        element.style.setProperty(property, value, 'important');
        savedMap.set(property, { ...saved, applied: element.style.getPropertyValue(property) });
        emailTracked.set(element, savedMap);
    }

    function restoreEmailStyles() {
        emailTracked.forEach((properties, element) => {
            properties.forEach((saved, property) => {
                if (element.style.getPropertyValue(property) !== saved.applied) return;
                if (element.style.getPropertyPriority(property) !== 'important') return;
                if (saved.value === '') element.style.removeProperty(property);
                else element.style.setProperty(property, saved.value, saved.priority);
            });
        });
        emailTracked.clear();
    }

    function readEmailNode(element, view) {
        const tag = element.tagName.toUpperCase();
        if (EMAIL_DARK_SCHEME.mediaTags.has(tag) || EMAIL_DARK_SCHEME.inertTags.has(tag)) return null;
        if (!(element instanceof Element)) return null;
        const computed = view.getComputedStyle(element);
        const childNodes = element.shadowRoot
            ? [...element.childNodes, ...element.shadowRoot.childNodes]
            : [...element.childNodes];
        const children = childNodes
            .filter(node => node.nodeType === 1)
            .map(node => readEmailNode(node, view))
            .filter(Boolean);
        const hasOwnText = childNodes.some(node => node.nodeType === 3 && (node.textContent || '').trim().length > 0);
        const backgroundImage = computed.backgroundImage;
        const hasImage = backgroundImage !== 'none';
        return {
            element,
            color: computed.color,
            backgroundColor: computed.backgroundColor,
            backgroundImage,
            backgroundSize: hasImage ? computed.backgroundSize : '',
            backgroundPosition: hasImage ? computed.backgroundPosition : '',
            backgroundRepeat: hasImage ? computed.backgroundRepeat : '',
            borders: [
                ['border-top-color', computed.borderTopWidth, computed.borderTopStyle, computed.borderTopColor],
                ['border-right-color', computed.borderRightWidth, computed.borderRightStyle, computed.borderRightColor],
                ['border-bottom-color', computed.borderBottomWidth, computed.borderBottomStyle, computed.borderBottomColor],
                ['border-left-color', computed.borderLeftWidth, computed.borderLeftStyle, computed.borderLeftColor]
            ],
            hasText: hasOwnText || children.some(child => child.hasText),
            children
        };
    }

    function collectEmailShadowRoots(snapshot, roots) {
        if (snapshot.element.shadowRoot) roots.add(snapshot.element.shadowRoot);
        snapshot.children.forEach(child => collectEmailShadowRoots(child, roots));
    }

    function applyEmailNode(snapshot, background) {
        let surface = background;
        const declared = parseEmailColor(snapshot.backgroundColor);
        if (declared) {
            const mapped = mapEmailBackground(declared);
            if (mapped) {
                setEmailStyle(snapshot.element, 'background-color', emailColorToCss(mapped));
                surface = emailComposite(mapped, background);
            } else {
                surface = emailComposite(declared, background);
            }
        }

        if (snapshot.backgroundImage && snapshot.backgroundImage !== 'none' && snapshot.hasText) {
            const overlay = { ...EMAIL_DARK_SCHEME.background, a: 0.85 };
            const overlayCss = emailColorToCss(overlay);
            setEmailStyle(snapshot.element, 'background-image', `linear-gradient(${overlayCss}, ${overlayCss}), ${snapshot.backgroundImage}`);
            setEmailStyle(snapshot.element, 'background-size', `${snapshot.backgroundSize}, ${snapshot.backgroundSize}`);
            setEmailStyle(snapshot.element, 'background-position', `${snapshot.backgroundPosition}, ${snapshot.backgroundPosition}`);
            setEmailStyle(snapshot.element, 'background-repeat', `${snapshot.backgroundRepeat}, ${snapshot.backgroundRepeat}`);
            surface = emailComposite(overlay, surface);
        }

        const foreground = parseEmailColor(snapshot.color);
        if (foreground) {
            const mapped = mapEmailForeground(foreground, surface);
            if (mapped) setEmailStyle(snapshot.element, 'color', emailColorToCss(mapped));
        }

        snapshot.borders.forEach(([property, width, style, color]) => {
            if (!width || width === '0px' || !style || style === 'none') return;
            const parsed = parseEmailColor(color);
            if (!parsed) return;
            const mapped = mapEmailBorder(parsed);
            if (mapped) setEmailStyle(snapshot.element, property, emailColorToCss(mapped));
        });

        snapshot.children.forEach(child => applyEmailNode(child, surface));
    }

    function reconnectEmailObserver() {
        if (!emailObserver) return;
        const options = {
            childList: true,
            characterData: true,
            subtree: true,
            attributes: true,
            attributeFilter: EMAIL_PALETTE_ATTRIBUTES
        };
        emailObserver.observe(document.documentElement, options);
        observedEmailRoots.forEach(root => {
            try {
                emailObserver.observe(root, options);
            } catch (error) {
                // 影子根可能已随邮件切换被移除
            }
        });
    }

    function applyEmailEngine() {
        const detail = document.querySelector('.mail-detail-content');
        const view = document.defaultView;
        if (emailObserver) emailObserver.disconnect();
        try {
            restoreEmailStyles();
            observedEmailRoots = [];
            if (!detail || !view) return;
            const snapshot = readEmailNode(detail, view);
            if (!snapshot) return;
            const roots = new Set();
            collectEmailShadowRoots(snapshot, roots);
            observedEmailRoots = [...roots];
            applyEmailNode(snapshot, EMAIL_DARK_SCHEME.background);
        } finally {
            reconnectEmailObserver();
        }
    }

    function isInEmailContent(node) {
        let current = node;
        while (current) {
            if (current instanceof Element && current.closest('.mail-detail-content')) return true;
            const root = current.getRootNode();
            if (!(root instanceof ShadowRoot)) return false;
            current = root.host;
        }
        return false;
    }

    function emailRecordsAffect(records) {
        for (const record of records) {
            const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
            if (target && isInEmailContent(target)) return true;
            const changed = [...record.addedNodes, ...record.removedNodes];
            for (const node of changed) {
                if (!(node instanceof Element)) continue;
                if (node.matches('.mail-detail-content') || node.querySelector('.mail-detail-content')) return true;
                if (isInEmailContent(node)) return true;
            }
        }
        return false;
    }

    function enableEmailEngine() {
        const view = document.defaultView;
        if (!view) return;
        if (!emailObserver) {
            emailObserver = new view.MutationObserver(records => {
                if (!emailRecordsAffect(records)) return;
                if (emailSyncTimer !== null) return;
                emailSyncTimer = view.setTimeout(() => {
                    emailSyncTimer = null;
                    if (state.enabled && state.emailDark && isDarkActive()) applyEmailEngine();
                }, 180);
            });
        }
        applyEmailEngine();
    }

    function disableEmailEngine() {
        if (emailSyncTimer !== null) {
            clearTimeout(emailSyncTimer);
            emailSyncTimer = null;
        }
        if (emailObserver) {
            emailObserver.disconnect();
            emailObserver = null;
        }
        observedEmailRoots = [];
        restoreEmailStyles();
    }

    function applyEmailDarkState() {
        const active = state.enabled && isDarkActive() && state.emailDark;
        if (active === emailEngineActive) return;
        emailEngineActive = active;
        if (active) {
            document.documentElement.setAttribute(CONFIG.emailAttribute, '');
            enableEmailEngine();
        } else {
            document.documentElement.removeAttribute(CONFIG.emailAttribute);
            disableEmailEngine();
        }
    }

    // 菜单
    function unregisterMenus() {
        if (typeof GM_unregisterMenuCommand !== 'function') return;
        state.menuIds.forEach(id => {
            try {
                GM_unregisterMenuCommand(id);
            } catch (error) {
                // 忽略卸载失败，重新注册时会覆盖
            }
        });
        state.menuIds = [];
    }

    function registerMenus() {
        unregisterMenus();
        if (typeof GM_registerMenuCommand !== 'function') return;
        try {
            const id = GM_registerMenuCommand('🎨 外观设置…', togglePanel);
            if (id !== undefined && id !== null) {
                state.menuIds.push(id);
            }
        } catch (error) {
            utils.error('注册外观设置菜单失败:', error);
        }
    }

    // 外观设置面板
    const PANEL_CSS = `
#${CONFIG.panelId} {
  position: fixed; top: 72px; right: 24px; z-index: 2147483000;
  width: 300px; max-height: calc(100vh - 120px); overflow: auto; box-sizing: border-box;
  padding: 14px; border-radius: 12px; border: 1px solid var(--bg_panel_blur_stroke, rgba(0, 0, 0, 0.12));
  background: var(--bg_white_web_alpha_090, #fff); color: var(--base_gray_100, #13181D);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35); backdrop-filter: blur(12px);
  font: 13px/1.5 "PingFang SC", "Microsoft YaHei", sans-serif;
}
#${CONFIG.panelId}[hidden] { display: none; }
#${CONFIG.panelId} .qqm-panel-head {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 8px; font-size: 14px; font-weight: 600;
}
#${CONFIG.panelId} .qqm-panel-close {
  border: 0; background: transparent; color: inherit; font-size: 18px; line-height: 1;
  cursor: pointer; padding: 2px 6px; border-radius: 6px;
}
#${CONFIG.panelId} .qqm-panel-close:hover { background: var(--base_gray_010, rgba(0, 0, 0, 0.06)); }
#${CONFIG.panelId} .qqm-group { margin-top: 12px; }
#${CONFIG.panelId} .qqm-group-title { font-size: 12px; opacity: 0.65; margin-bottom: 5px; }
#${CONFIG.panelId} .qqm-option {
  display: flex; align-items: center; gap: 8px; width: 100%; box-sizing: border-box;
  border: 0; background: transparent; color: inherit; text-align: left;
  padding: 7px 8px; border-radius: 8px; cursor: pointer; font: inherit;
}
#${CONFIG.panelId} .qqm-option:hover,
#${CONFIG.panelId} .qqm-switch-row:hover { background: var(--base_gray_010, rgba(0, 0, 0, 0.06)); }
#${CONFIG.panelId} .qqm-option.is-active { background: var(--base_gray_015, rgba(0, 0, 0, 0.08)); }
#${CONFIG.panelId} .qqm-check { margin-left: auto; opacity: 0; }
#${CONFIG.panelId} .qqm-option.is-active .qqm-check { opacity: 1; }
#${CONFIG.panelId} .qqm-swatch {
  width: 16px; height: 16px; border-radius: 50%; flex: 0 0 auto;
  border: 2px solid var(--base_gray_040, rgba(0, 0, 0, 0.3));
}
#${CONFIG.panelId} .qqm-switch-row {
  display: flex; align-items: center; gap: 8px; width: 100%; box-sizing: border-box;
  border: 0; background: transparent; color: inherit; text-align: left;
  padding: 7px 8px; border-radius: 8px; cursor: pointer; font: inherit;
}
#${CONFIG.panelId} .qqm-switch {
  margin-left: auto; width: 34px; height: 20px; border-radius: 10px; flex: 0 0 auto;
  background: var(--base_gray_030, rgba(0, 0, 0, 0.2)); position: relative; transition: background 0.15s;
}
#${CONFIG.panelId} .qqm-switch::after {
  content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px;
  border-radius: 50%; background: #fff; transition: transform 0.15s;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
}
#${CONFIG.panelId} .qqm-switch-row.is-active .qqm-switch { background: #2F6FED; }
#${CONFIG.panelId} .qqm-switch-row.is-active .qqm-switch::after { transform: translateX(14px); }
#${CONFIG.panelId} .qqm-hint { font-size: 11px; opacity: 0.6; margin-top: 2px; }
#${CONFIG.panelId} .qqm-slider-row { padding: 7px 8px; }
#${CONFIG.panelId} .qqm-slider-head {
  display: flex; justify-content: space-between; font-size: 12px; opacity: 0.8; margin-bottom: 6px;
}
#${CONFIG.panelId} .qqm-slider {
  width: 100%; margin: 0; -webkit-appearance: none; appearance: none;
  height: 4px; border-radius: 2px; background: var(--base_gray_020, rgba(0, 0, 0, 0.12)); outline: none;
}
#${CONFIG.panelId} .qqm-slider::-webkit-slider-thumb {
  -webkit-appearance: none; width: 14px; height: 14px; border-radius: 50%;
  background: #2F6FED; border: 2px solid #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35); cursor: pointer;
}
#${CONFIG.panelId} .qqm-slider::-moz-range-thumb {
  width: 14px; height: 14px; border-radius: 50%;
  background: #2F6FED; border: 2px solid #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35); cursor: pointer;
}
#${CONFIG.panelId} .qqm-slider-scale {
  display: flex; justify-content: space-between; font-size: 11px; opacity: 0.55; margin-top: 4px;
}
`;

    const panelRefs = {
        enabled: null,
        mode: new Map(),
        theme: new Map(),
        brightnessInput: null,
        brightnessValue: null,
        emailSwitch: null
    };
    let panelElement = null;

    function ensurePanelStyle() {
        if (document.getElementById(CONFIG.panelStyleId)) return;
        const style = document.createElement('style');
        style.id = CONFIG.panelStyleId;
        style.textContent = PANEL_CSS;
        (document.head || document.documentElement).appendChild(style);
    }

    function toggleOption(button, active) {
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-checked', active ? 'true' : 'false');
    }

    function brightnessText(value) {
        if (value === 0) return '标准';
        return value > 0 ? `+${value}%` : `${value}%`;
    }

    function createOption(label, active, onSelect, swatch) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'qqm-option';
        button.setAttribute('role', 'radio');
        button.setAttribute('aria-checked', active ? 'true' : 'false');
        if (active) button.classList.add('is-active');
        if (swatch) {
            const dot = document.createElement('span');
            dot.className = 'qqm-swatch';
            dot.style.background = swatch.surface;
            dot.style.borderColor = swatch.text;
            button.appendChild(dot);
        }
        const text = document.createElement('span');
        text.textContent = label;
        button.appendChild(text);
        const check = document.createElement('span');
        check.className = 'qqm-check';
        check.textContent = '✓';
        button.appendChild(check);
        button.addEventListener('click', () => {
            onSelect();
            syncPanel();
        });
        return button;
    }

    function createGroup(title, children) {
        const group = document.createElement('div');
        group.className = 'qqm-group';
        const heading = document.createElement('div');
        heading.className = 'qqm-group-title';
        heading.textContent = title;
        group.appendChild(heading);
        children.forEach(child => group.appendChild(child));
        return group;
    }

    function ensurePanel() {
        if (panelElement && panelElement.isConnected) return panelElement;
        ensurePanelStyle();
        panelElement = document.createElement('div');
        panelElement.id = CONFIG.panelId;
        panelElement.setAttribute('role', 'dialog');
        panelElement.setAttribute('aria-label', 'QQ邮箱外观设置');
        panelElement.hidden = true;

        const head = document.createElement('div');
        head.className = 'qqm-panel-head';
        const title = document.createElement('span');
        title.textContent = 'QQ邮箱外观设置';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'qqm-panel-close';
        close.setAttribute('aria-label', '关闭外观设置');
        close.textContent = '×';
        close.addEventListener('click', closePanel);
        head.appendChild(title);
        head.appendChild(close);
        panelElement.appendChild(head);

        const enabledSwitch = document.createElement('button');
        enabledSwitch.type = 'button';
        enabledSwitch.className = 'qqm-switch-row';
        enabledSwitch.setAttribute('role', 'switch');
        enabledSwitch.setAttribute('aria-checked', state.enabled ? 'true' : 'false');
        const enabledLabel = document.createElement('span');
        enabledLabel.textContent = '启用深色模式';
        const enabledVisual = document.createElement('span');
        enabledVisual.className = 'qqm-switch';
        enabledSwitch.appendChild(enabledLabel);
        enabledSwitch.appendChild(enabledVisual);
        enabledSwitch.addEventListener('click', () => {
            toggleEnabled();
            syncPanel();
        });
        panelRefs.enabled = enabledSwitch;
        panelElement.appendChild(enabledSwitch);

        const modeNodes = CONFIG.modes.map(mode => {
            const button = createOption(`${MODE_ICONS[mode]} ${MODE_LABELS[mode]}`, state.mode === mode, () => selectMode(mode));
            panelRefs.mode.set(mode, button);
            return button;
        });

        const emailSwitch = document.createElement('button');
        emailSwitch.type = 'button';
        emailSwitch.className = 'qqm-switch-row';
        emailSwitch.setAttribute('role', 'switch');
        emailSwitch.setAttribute('aria-checked', state.emailDark ? 'true' : 'false');
        const emailLabel = document.createElement('span');
        emailLabel.textContent = '邮件内容深色';
        const emailVisual = document.createElement('span');
        emailVisual.className = 'qqm-switch';
        emailSwitch.appendChild(emailLabel);
        emailSwitch.appendChild(emailVisual);
        emailSwitch.addEventListener('click', () => {
            toggleEmailDark();
            syncPanel();
        });
        panelRefs.emailSwitch = emailSwitch;

        const modeGroup = createGroup('模式', modeNodes);
        panelElement.appendChild(modeGroup);

        const readerGroup = createGroup('阅读区', [emailSwitch]);
        const emailHint = document.createElement('div');
        emailHint.className = 'qqm-hint';
        emailHint.textContent = '逐元素调色阅读区邮件，图片保持原样';
        readerGroup.appendChild(emailHint);
        panelElement.appendChild(readerGroup);

        const themeNodes = CONFIG.themes.map(theme => {
            const palette = PALETTES[theme];
            const button = createOption(
                THEME_LABELS[theme],
                state.theme === theme,
                () => selectTheme(theme),
                { surface: palette.surface, text: palette.text }
            );
            panelRefs.theme.set(theme, button);
            return button;
        });
        panelElement.appendChild(createGroup('样式', themeNodes));

        const brightnessRow = document.createElement('div');
        brightnessRow.className = 'qqm-slider-row';

        const brightnessHead = document.createElement('div');
        brightnessHead.className = 'qqm-slider-head';
        const brightnessLabelText = document.createElement('span');
        brightnessLabelText.textContent = '文字亮度';
        const brightnessValue = document.createElement('span');
        brightnessValue.textContent = brightnessText(state.brightness);
        brightnessHead.appendChild(brightnessLabelText);
        brightnessHead.appendChild(brightnessValue);

        const brightnessInput = document.createElement('input');
        brightnessInput.type = 'range';
        brightnessInput.className = 'qqm-slider';
        brightnessInput.min = String(CONFIG.brightnessMin);
        brightnessInput.max = String(CONFIG.brightnessMax);
        brightnessInput.step = String(CONFIG.brightnessStep);
        brightnessInput.value = String(state.brightness);
        brightnessInput.setAttribute('aria-label', '文字亮度');

        const updateBrightnessLabel = () => {
            brightnessValue.textContent = brightnessText(Number(brightnessInput.value));
        };
        brightnessInput.addEventListener('input', () => {
            updateBrightnessLabel();
            previewBrightness(Number(brightnessInput.value));
        });
        brightnessInput.addEventListener('change', () => {
            commitBrightness(Number(brightnessInput.value));
            updateBrightnessLabel();
        });

        const brightnessScale = document.createElement('div');
        brightnessScale.className = 'qqm-slider-scale';
        const scaleMin = document.createElement('span');
        scaleMin.textContent = '更柔和';
        const scaleMax = document.createElement('span');
        scaleMax.textContent = '更明亮';
        brightnessScale.appendChild(scaleMin);
        brightnessScale.appendChild(scaleMax);

        brightnessRow.appendChild(brightnessHead);
        brightnessRow.appendChild(brightnessInput);
        brightnessRow.appendChild(brightnessScale);
        panelRefs.brightnessInput = brightnessInput;
        panelRefs.brightnessValue = brightnessValue;
        panelElement.appendChild(createGroup('字体亮度', [brightnessRow]));

        document.body.appendChild(panelElement);
        return panelElement;
    }

    function syncPanel() {
        if (!panelElement) return;
        if (panelRefs.enabled) {
            panelRefs.enabled.classList.toggle('is-active', state.enabled);
            panelRefs.enabled.setAttribute('aria-checked', state.enabled ? 'true' : 'false');
        }
        panelRefs.mode.forEach((button, mode) => toggleOption(button, state.mode === mode));
        panelRefs.theme.forEach((button, theme) => toggleOption(button, state.theme === theme));
        if (panelRefs.brightnessInput) {
            panelRefs.brightnessInput.value = String(state.brightness);
        }
        if (panelRefs.brightnessValue) {
            panelRefs.brightnessValue.textContent = brightnessText(state.brightness);
        }
        if (panelRefs.emailSwitch) {
            panelRefs.emailSwitch.classList.toggle('is-active', state.emailDark);
            panelRefs.emailSwitch.setAttribute('aria-checked', state.emailDark ? 'true' : 'false');
        }
    }

    function onPanelPointerDown(event) {
        if (panelElement && !panelElement.contains(event.target)) closePanel();
    }

    function onPanelKeydown(event) {
        if (event.key === 'Escape') closePanel();
    }

    function openPanel() {
        const panel = ensurePanel();
        syncPanel();
        panel.hidden = false;
        document.addEventListener('pointerdown', onPanelPointerDown, true);
        document.addEventListener('keydown', onPanelKeydown, true);
        const close = panel.querySelector('.qqm-panel-close');
        if (close) close.focus();
    }

    function closePanel() {
        if (!panelElement) return;
        panelElement.hidden = true;
        document.removeEventListener('pointerdown', onPanelPointerDown, true);
        document.removeEventListener('keydown', onPanelKeydown, true);
    }

    function togglePanel() {
        if (panelElement && !panelElement.hidden) closePanel();
        else openPanel();
    }

    function selectMode(mode) {
        if (!CONFIG.modes.includes(mode) || state.mode === mode) return;
        state.mode = mode;
        storage.write(CONFIG.storageKeys.mode, mode);
        applyMode();
    }

    function selectTheme(theme) {
        if (!CONFIG.themes.includes(theme) || state.theme === theme) return;
        state.theme = theme;
        storage.write(CONFIG.storageKeys.theme, theme);
        renderStyle();
        applyMode();
    }

    let brightnessFrame = null;

    function previewBrightness(value) {
        state.brightness = utils.normalizeBrightness(value);
        if (brightnessFrame !== null) return;
        brightnessFrame = window.requestAnimationFrame(() => {
            brightnessFrame = null;
            renderStyle(false);
        });
    }

    function commitBrightness(value) {
        state.brightness = utils.normalizeBrightness(value);
        storage.write(CONFIG.storageKeys.brightness, state.brightness);
        renderStyle(false);
    }

    function toggleEnabled() {
        state.enabled = !state.enabled;
        storage.write(CONFIG.storageKeys.enabled, state.enabled);
        applyMode();
    }

    function toggleEmailDark() {
        state.emailDark = !state.emailDark;
        storage.write(CONFIG.storageKeys.emailDark, state.emailDark);
        applyEmailDarkState();
    }

    // 系统主题监听
    function watchSystemTheme() {
        let query;
        try {
            query = window.matchMedia(CONFIG.systemDarkQuery);
        } catch (error) {
            return;
        }

        const onChange = () => {
            if (state.mode === 'auto') applyMode();
        };

        if (typeof query.addEventListener === 'function') {
            query.addEventListener('change', onChange);
        } else if (typeof query.addListener === 'function') {
            query.addListener(onChange);
        }
    }

    // 启动
    function bootstrap() {
        // 样式在首帧前注入；未激活时根属性不存在，不产生视觉变化
        renderStyle();
        applyMode();
        registerMenus();
        watchSystemTheme();
        const version = typeof GM_info !== 'undefined' && GM_info.script ? GM_info.script.version : 'unknown';
        utils.log(`已启用 v${version}，开关: ${state.enabled ? 'on' : 'off'}，模式: ${state.mode}，样式: ${state.theme}，亮度: ${state.brightness}，邮件深色: ${state.emailDark ? 'on' : 'off'}`);
    }

    /**
     * 启动入口
     * document-start 阶段 documentElement 可能尚未创建，需等待其出现
     * @returns {boolean} 是否已启动
     */
    function start() {
        const root = document.documentElement;
        if (!root) return false;
        // 防止重复注入（同一文档只运行一次）
        if (root.hasAttribute('data-qqm-init')) return true;
        root.setAttribute('data-qqm-init', '');
        bootstrap();
        return true;
    }

    if (!start()) {
        const onReady = () => {
            start();
            observer.disconnect();
        };
        const observer = new MutationObserver(() => {
            if (!start()) return;
            observer.disconnect();
            document.removeEventListener('DOMContentLoaded', onReady);
        });
        observer.observe(document, { childList: true });
        document.addEventListener('DOMContentLoaded', onReady, { once: true });
    }
})();
