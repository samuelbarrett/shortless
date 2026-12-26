// ==UserScript==
// @name         YouTube Clean Feed
// @description  Hides Shorts and Community Posts on YouTube, except on the pages you choose
// @version      0.1.0
// @match        *://m.youtube.com/*
// @match        *://www.youtube.com/*
// @run-at       document-start
// @inject-into  content
// @noframes
// ==/UserScript==

(() => {
  'use strict';

  const HIDE_SHORTS = true;
  const HIDE_POSTS = true;
  // Pages where each stays visible: 'search', 'subscriptions', 'channel'
  const SHOW_SHORTS_ON = ['search', 'subscriptions', 'channel'];
  const SHOW_POSTS_ON = ['search', 'subscriptions', 'channel'];
  const REDIRECT_SHORTS = true; // open /shorts/ID in the normal player

  const LINK = 'a[href*="/shorts/"]';
  const LOCKUP = 'ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2';

  // Shorts buttons in YouTube's own menus: hidden on every page.
  const nav = [
    'ytm-pivot-bar-item-renderer:has(.pivot-shorts)',
    'ytd-guide-entry-renderer:has(a[title="Shorts"])',
    'ytd-mini-guide-entry-renderer[aria-label="Shorts"]',
  ];

  const shorts = [
    // Mobile: shelves, single cards
    'ytm-reel-shelf-renderer',
    `ytm-rich-section-renderer:has(${LINK}, ${LOCKUP})`,
    `grid-shelf-view-model:has(${LINK}, ${LOCKUP})`,
    `ytm-rich-item-renderer:has(${LINK}, ${LOCKUP})`,
    `ytm-video-with-context-renderer:has(${LINK})`,
    `ytm-compact-video-renderer:has(${LINK})`,
    `yt-lockup-view-model:has(${LINK})`,
    'ytm-shorts-lockup-view-model',
    'ytm-shorts-lockup-view-model-v2',
    'yt-tab-shape[tab-title="Shorts"]',
    // Desktop
    'ytd-reel-shelf-renderer',
    'ytd-rich-shelf-renderer[is-shorts]',
    `ytd-rich-section-renderer:has(${LINK})`,
    `ytd-rich-item-renderer:has(${LINK})`,
    `ytd-video-renderer:has(${LINK})`,
    `ytd-compact-video-renderer:has(${LINK})`,
  ];

  // Scoped to feed containers, so a channel's own Posts tab still works.
  const M_POST = 'ytm-post-renderer, ytm-backstage-post-renderer, yt-post-header, yt-post-view-model';
  const D_POST = 'ytd-post-renderer, ytd-backstage-post-renderer, yt-post-header, yt-post-view-model';
  const posts = [
    `ytm-rich-item-renderer:has(${M_POST})`,
    `ytm-rich-section-renderer:has(${M_POST})`,
    '[tab-identifier^="FE"] ytm-backstage-post-thread-renderer',
    `ytd-rich-item-renderer:has(${D_POST})`,
    `ytd-rich-section-renderer:has(${D_POST})`,
    'ytd-rich-item-renderer[is-post]',
  ];

  // One rule per selector: an unsupported selector only loses its own rule.
  // Each group switches off while <html> carries its "show" marker.
  const SHOW_SHORTS = 'data-ycf-show-shorts';
  const SHOW_POSTS = 'data-ycf-show-posts';
  const unless = (marker, list) => list.map((s) => `html:not([${marker}]) ${s}`);
  const css = [
    ...(HIDE_SHORTS ? [...nav, ...unless(SHOW_SHORTS, shorts)] : []),
    ...(HIDE_POSTS ? unless(SHOW_POSTS, posts) : []),
  ]
    .map((s) => `${s} { display: none !important; }`)
    .join('\n');

  const pageType = () => {
    const path = location.pathname;
    if (path === '/results') return 'search';
    if (/^\/feed\/subscriptions(\/|$)/.test(path)) return 'subscriptions';
    if (/^\/(@|channel\/|c\/|user\/)/.test(path)) return 'channel';
    return 'other';
  };

  // YouTube changes pages without reloading, so re-check the address whenever
  // the page content changes. This runs before the new content is painted.
  const markPage = () => {
    const root = document.documentElement;
    if (!root) return;
    const page = pageType();
    for (const [marker, pages] of [[SHOW_SHORTS, SHOW_SHORTS_ON], [SHOW_POSTS, SHOW_POSTS_ON]]) {
      const on = pages.includes(page);
      if (root.hasAttribute(marker) !== on) root.toggleAttribute(marker, on);
    }
  };
  markPage();
  new MutationObserver(markPage).observe(document, { childList: true, subtree: true });
  window.addEventListener('popstate', markPage);

  const addStyle = () => {
    const root = document.head || document.documentElement;
    if (!root) return false;
    const style = document.createElement('style');
    style.id = 'yt-clean-feed';
    style.textContent = css;
    root.append(style);
    return true;
  };
  if (!addStyle()) {
    const mo = new MutationObserver(() => { if (addStyle()) mo.disconnect(); });
    mo.observe(document, { childList: true });
  }

  if (REDIRECT_SHORTS) {
    const watchUrl = (href) => {
      const url = new URL(href, location.href);
      const id = url.pathname.match(/^\/shorts\/([\w-]{11})/)?.[1];
      return id && url.hostname.endsWith('youtube.com') ? `/watch?v=${id}` : null;
    };
    const here = watchUrl(location.href);
    if (here) location.replace(here);

    // YouTube swaps pages without reloading, so catch taps on Shorts links too.
    document.addEventListener('click', (e) => {
      const a = e.target.closest?.('a[href*="/shorts/"]');
      const to = a && watchUrl(a.href);
      if (!to) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      location.assign(to);
    }, true);
  }
})();
