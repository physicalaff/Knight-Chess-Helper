/* Do not read the current tab, inject scripts or pass it any analysis. The
 * extension gets no access to websites. Pressing the icon always opens the
 * same extension-owned document, with no imported URL, position or history. */
chrome.action.onClicked.addListener(() => {
    chrome.tabs.create({ url: chrome.runtime.getURL('review.html') }).catch(() => {});
});
