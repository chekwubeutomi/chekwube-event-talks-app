/**
 * BigQuery Release Radar - Client Application JavaScript
 */

document.addEventListener('DOMContentLoaded', () => {
  // State Management
  let allUpdates = [];
  let currentCategory = 'all';
  let searchQuery = '';
  let activeUpdateForTweet = null;
  let currentPresetStyle = 'standard';
  let bookmarkedIds = new Set(JSON.parse(localStorage.getItem('bq_bookmarks') || '[]'));

  // Theme Toggle Elements
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const themeIcon = document.getElementById('themeIcon');
  const themeText = document.getElementById('themeText');

  // DOM Elements
  const exportCsvBtn = document.getElementById('exportCsvBtn');
  const refreshBtn = document.getElementById('refreshBtn');
  const refreshIcon = document.getElementById('refreshIcon');
  const refreshText = document.getElementById('refreshText');
  const searchInput = document.getElementById('searchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  const categoryFilters = document.getElementById('categoryFilters');
  const notesGrid = document.getElementById('notesGrid');
  const loadingState = document.getElementById('loadingState');
  const emptyState = document.getElementById('emptyState');
  const emptyStateMessage = document.getElementById('emptyStateMessage');
  const resetFiltersBtn = document.getElementById('resetFiltersBtn');
  
  // Dashboard Stats Elements
  const statTotalCount = document.getElementById('statTotalCount');
  const statFeatureCount = document.getElementById('statFeatureCount');
  const statChangeCount = document.getElementById('statChangeCount');
  const statLastUpdated = document.getElementById('statLastUpdated');
  const cacheStatusText = document.getElementById('cacheStatusText');
  const bookmarkCount = document.getElementById('bookmarkCount');

  // Modal Elements
  const tweetModal = document.getElementById('tweetModal');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const tweetTextarea = document.getElementById('tweetTextarea');
  const charCounter = document.getElementById('charCounter');
  const characterBar = document.getElementById('characterBar');
  const charWarning = document.getElementById('charWarning');
  const modalSnippetCategory = document.getElementById('modalSnippetCategory');
  const modalSnippetDate = document.getElementById('modalSnippetDate');
  const modalSnippetText = document.getElementById('modalSnippetText');
  const copyTweetBtn = document.getElementById('copyTweetBtn');
  const launchTweetBtn = document.getElementById('launchTweetBtn');
  const stylePresetBtns = document.querySelectorAll('.preset-btn');

  // --------------------------------------------------------------------------
  // Data Fetching
  // --------------------------------------------------------------------------
  async function fetchReleaseNotes(forceRefresh = false) {
    // Show spinner on refresh button
    refreshIcon.classList.add('spin-animation');
    refreshBtn.disabled = true;
    if (forceRefresh) {
      refreshText.textContent = 'Syncing...';
    }

    if (allUpdates.length === 0) {
      loadingState.classList.remove('hidden');
      notesGrid.classList.add('hidden');
      emptyState.classList.add('hidden');
    }

    try {
      const url = forceRefresh ? '/api/notes?refresh=true' : '/api/notes';
      const response = await fetch(url);
      const result = await response.json();

      if (result.status === 'success' && result.data) {
        allUpdates = result.data.updates || [];
        
        // Update Stats
        updateDashboardStats(result);
        
        // Render UI
        renderNotes();

        const timeStr = new Date(result.fetched_at * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        statLastUpdated.textContent = timeStr;
        cacheStatusText.textContent = result.cached ? 'Loaded from Cache' : 'Live Sync Complete';

        if (forceRefresh) {
          showToast('Feed refreshed successfully!', 'success');
        }
      } else {
        showToast(result.message || 'Failed to fetch release notes', 'error');
      }
    } catch (err) {
      console.error('Fetch error:', err);
      showToast('Network error while connecting to Flask server', 'error');
    } finally {
      refreshIcon.classList.remove('spin-animation');
      refreshBtn.disabled = false;
      refreshText.textContent = 'Refresh Feed';
      loadingState.classList.add('hidden');
    }
  }

  // --------------------------------------------------------------------------
  // Stats & Bookmarks
  // --------------------------------------------------------------------------
  function updateDashboardStats(result) {
    const data = result.data;
    statTotalCount.textContent = data.total_updates || allUpdates.length;

    const categories = data.categories || {};
    statFeatureCount.textContent = categories['Feature'] || 0;
    
    const changesCount = (categories['Change'] || 0) + (categories['Issue'] || 0);
    statChangeCount.textContent = changesCount;

    bookmarkCount.textContent = bookmarkedIds.size;
  }

  function toggleBookmark(updateId) {
    if (bookmarkedIds.has(updateId)) {
      bookmarkedIds.delete(updateId);
      showToast('Removed from bookmarks', 'info');
    } else {
      bookmarkedIds.add(updateId);
      showToast('Added to bookmarks', 'success');
    }
    localStorage.setItem('bq_bookmarks', JSON.stringify(Array.from(bookmarkedIds)));
    bookmarkCount.textContent = bookmarkedIds.size;
    renderNotes();
  }

  // --------------------------------------------------------------------------
  // Filter & Search Logic
  // --------------------------------------------------------------------------
  function getFilteredUpdates() {
    return allUpdates.filter(item => {
      // Category filter
      let matchesCat = true;
      if (currentCategory === 'bookmarks') {
        matchesCat = bookmarkedIds.has(item.id);
      } else if (currentCategory !== 'all') {
        matchesCat = item.category.toLowerCase() === currentCategory.toLowerCase();
      }

      // Search query filter
      let matchesSearch = true;
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const inText = item.text.toLowerCase().includes(q);
        const inDate = item.date.toLowerCase().includes(q);
        const inCat = item.category.toLowerCase().includes(q);
        matchesSearch = inText || inDate || inCat;
      }

      return matchesCat && matchesSearch;
    });
  }

  // --------------------------------------------------------------------------
  // UI Rendering
  // --------------------------------------------------------------------------
  function renderNotes() {
    const filtered = getFilteredUpdates();

    if (filtered.length === 0) {
      notesGrid.classList.add('hidden');
      emptyState.classList.remove('hidden');
      if (currentCategory === 'bookmarks' && bookmarkedIds.size === 0) {
        emptyStateMessage.textContent = 'You have not bookmarked any release notes yet. Click the bookmark icon on any card to save it.';
      } else {
        emptyStateMessage.textContent = 'No release notes match your active filters or search terms.';
      }
      return;
    }

    emptyState.classList.add('hidden');
    notesGrid.classList.remove('hidden');
    notesGrid.innerHTML = '';

    filtered.forEach(item => {
      const isBookmarked = bookmarkedIds.has(item.id);
      const catClass = (item.category || 'General').toLowerCase();

      const card = document.createElement('article');
      card.className = 'note-card';
      card.setAttribute('data-category', item.category);

      card.innerHTML = `
        <div>
          <div class="card-header">
            <span class="badge badge-${catClass}">
              <i class="${getCategoryIcon(item.category)}"></i>
              ${escapeHtml(item.category)}
            </span>
            <span class="card-date">
              <i class="fa-regular fa-calendar"></i>
              ${escapeHtml(item.date)}
            </span>
          </div>
          <div class="card-body">
            ${item.html || item.text}
          </div>
        </div>
        <div class="card-footer">
          <div class="card-actions-left">
            <button class="icon-btn ${isBookmarked ? 'bookmarked' : ''}" data-action="bookmark" data-id="${item.id}" title="${isBookmarked ? 'Remove Bookmark' : 'Bookmark Update'}">
              <i class="${isBookmarked ? 'fa-solid' : 'fa-regular'} fa-bookmark"></i>
            </button>
            <button class="icon-btn" data-action="copy" data-id="${item.id}" title="Copy Raw Text">
              <i class="fa-regular fa-copy"></i>
            </button>
            <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="icon-btn" title="View in Google Docs">
              <i class="fa-solid fa-arrow-up-right-from-square"></i>
            </a>
          </div>
          <button class="btn-tweet-card" data-action="tweet" data-id="${item.id}">
            <i class="fa-brands fa-x-twitter"></i> Tweet
          </button>
        </div>
      `;

      // Event delegation inside card
      card.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;

        const action = btn.getAttribute('data-action');
        const id = btn.getAttribute('data-id');

        if (action === 'bookmark') {
          toggleBookmark(id);
        } else if (action === 'copy') {
          const formattedNote = `[BigQuery Release Note - ${item.date}]\nCategory: ${item.category}\n\n${item.text}\n\nDoc Link: ${item.link}`;
          copyToClipboard(formattedNote, 'Release note copied to clipboard!', btn);
        } else if (action === 'tweet') {
          openTweetModal(item);
        }
      });

      notesGrid.appendChild(card);
    });
  }

  function getCategoryIcon(cat) {
    switch ((cat || '').toLowerCase()) {
      case 'feature': return 'fa-solid fa-wand-magic-sparkles';
      case 'change': return 'fa-solid fa-code-compare';
      case 'issue': return 'fa-solid fa-bug';
      case 'deprecated': return 'fa-solid fa-triangle-exclamation';
      default: return 'fa-solid fa-bullhorn';
    }
  }

  // --------------------------------------------------------------------------
  // Tweet Composer & Backend Generator Integration
  // --------------------------------------------------------------------------
  async function openTweetModal(updateItem) {
    activeUpdateForTweet = updateItem;

    // Fill snippet box
    modalSnippetCategory.textContent = updateItem.category;
    modalSnippetDate.textContent = updateItem.date;
    modalSnippetText.textContent = updateItem.text;

    // Reset style selection UI
    stylePresetBtns.forEach(b => {
      if (b.getAttribute('data-style') === currentPresetStyle) {
        b.classList.add('active');
      } else {
        b.classList.remove('active');
      }
    });

    // Request Tweet text from Flask backend API
    await updateTweetTextFromBackend();

    // Show modal
    tweetModal.classList.remove('hidden');
    tweetTextarea.focus();
  }

  async function updateTweetTextFromBackend() {
    if (!activeUpdateForTweet) return;

    try {
      const response = await fetch('/api/generate-tweet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: activeUpdateForTweet.text,
          date: activeUpdateForTweet.date,
          category: activeUpdateForTweet.category,
          link: activeUpdateForTweet.link,
          style: currentPresetStyle
        })
      });

      const res = await response.json();
      if (res.status === 'success') {
        tweetTextarea.value = res.tweet;
        updateCharCounter();
      }
    } catch (err) {
      console.error('Error generating tweet:', err);
    }
  }

  function updateCharCounter() {
    const val = tweetTextarea.value || '';
    const len = val.length;
    const max = 280;

    charCounter.textContent = `${len} / ${max}`;
    const pct = Math.min(100, (len / max) * 100);
    characterBar.style.width = `${pct}%`;

    if (len > max) {
      characterBar.className = 'character-bar danger';
      charWarning.classList.remove('hidden');
      launchTweetBtn.disabled = true;
      launchTweetBtn.style.opacity = '0.5';
    } else if (len > 240) {
      characterBar.className = 'character-bar warning';
      charWarning.classList.add('hidden');
      launchTweetBtn.disabled = false;
      launchTweetBtn.style.opacity = '1';
    } else {
      characterBar.className = 'character-bar';
      charWarning.classList.add('hidden');
      launchTweetBtn.disabled = false;
      launchTweetBtn.style.opacity = '1';
    }
  }

  function closeTweetModal() {
    tweetModal.classList.add('hidden');
    activeUpdateForTweet = null;
  }

  function launchTwitterIntent() {
    const text = tweetTextarea.value;
    if (!text.trim()) return;

    // Use official X / Twitter intent URL
    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(tweetUrl, '_blank', 'noopener,noreferrer,width=600,height=500');
    showToast('Opening Twitter composer window...', 'success');
  }

  // --------------------------------------------------------------------------
  // Helper Utilities & Export
  // --------------------------------------------------------------------------
  function copyToClipboard(text, successMsg, btnElement = null) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(successMsg || 'Copied to clipboard!', 'success');
      
      if (btnElement) {
        btnElement.classList.add('copied');
        const icon = btnElement.querySelector('i');
        const origIconClass = icon ? icon.className : '';
        if (icon) icon.className = 'fa-solid fa-check';

        setTimeout(() => {
          btnElement.classList.remove('copied');
          if (icon) icon.className = origIconClass;
        }, 1500);
      }
    }).catch(err => {
      console.error('Clipboard copy failed:', err);
      showToast('Failed to copy to clipboard', 'error');
    });
  }

  function exportToCSV() {
    const filtered = getFilteredUpdates();
    if (!filtered || filtered.length === 0) {
      showToast('No release notes available to export', 'error');
      return;
    }

    const headers = ["Date", "Category", "Summary", "Documentation_URL"];
    const csvRows = [headers.join(",")];

    filtered.forEach(item => {
      const escapeCsv = (str) => `"${(str || '').replace(/"/g, '""')}"`;
      const row = [
        escapeCsv(item.date),
        escapeCsv(item.category),
        escapeCsv(item.text),
        escapeCsv(item.link)
      ];
      csvRows.push(row.join(","));
    });

    const csvContent = csvRows.join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const dateStr = new Date().toISOString().split('T')[0];
    const downloadLink = document.createElement("a");
    downloadLink.setAttribute("href", url);
    downloadLink.setAttribute("download", `BigQuery_Release_Notes_${dateStr}.csv`);
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    URL.revokeObjectURL(url);

    showToast(`Exported ${filtered.length} release notes to CSV!`, 'success');
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = 'toast';

    let iconClass = 'fa-solid fa-circle-info';
    if (type === 'success') iconClass = 'fa-solid fa-circle-check';
    if (type === 'error') iconClass = 'fa-solid fa-triangle-exclamation';

    toast.innerHTML = `<i class="${iconClass}"></i> <span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>"']/g, match => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[match]);
  }

  // --------------------------------------------------------------------------
  // Event Listeners
  // --------------------------------------------------------------------------
  if (exportCsvBtn) exportCsvBtn.addEventListener('click', exportToCSV);
  refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));

  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    if (searchQuery.trim() !== '') {
      clearSearchBtn.classList.remove('hidden');
    } else {
      clearSearchBtn.classList.add('hidden');
    }
    renderNotes();
  });

  clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.classList.add('hidden');
    renderNotes();
  });

  categoryFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('.pill-btn');
    if (!btn) return;

    document.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    currentCategory = btn.getAttribute('data-category');
    renderNotes();
  });

  resetFiltersBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.classList.add('hidden');
    currentCategory = 'all';
    document.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
    document.querySelector('.pill-btn[data-category="all"]').classList.add('active');
    renderNotes();
  });

  // Modal Listeners
  closeModalBtn.addEventListener('click', closeTweetModal);
  tweetModal.addEventListener('click', (e) => {
    if (e.target === tweetModal) closeTweetModal();
  });

  tweetTextarea.addEventListener('input', updateCharCounter);

  stylePresetBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      stylePresetBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentPresetStyle = btn.getAttribute('data-style');
      await updateTweetTextFromBackend();
    });
  });

  copyTweetBtn.addEventListener('click', () => {
    copyToClipboard(tweetTextarea.value, 'Tweet text copied to clipboard!');
  });

  launchTweetBtn.addEventListener('click', launchTwitterIntent);

  // --------------------------------------------------------------------------
  // Theme Toggle Logic
  // --------------------------------------------------------------------------
  function applyTheme(theme) {
    if (theme === 'light') {
      document.documentElement.setAttribute('data-theme', 'light');
      if (themeIcon) themeIcon.className = 'fa-solid fa-moon';
      if (themeText) themeText.textContent = 'Dark';
      localStorage.setItem('bq_theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
      if (themeIcon) themeIcon.className = 'fa-solid fa-sun';
      if (themeText) themeText.textContent = 'Light';
      localStorage.setItem('bq_theme', 'dark');
    }
  }

  function initTheme() {
    const savedTheme = localStorage.getItem('bq_theme') || 'dark';
    applyTheme(savedTheme);
  }

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      applyTheme(isLight ? 'dark' : 'light');
      showToast(`Switched to ${isLight ? 'Dark' : 'Light'} mode`, 'info');
    });
  }

  // Initialize theme on startup
  initTheme();

  // Initial Fetch
  fetchReleaseNotes(false);
});
