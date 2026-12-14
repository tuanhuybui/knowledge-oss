const currentScript = document.currentScript;

(async function() {
  if (window.self !== window.top) return; // Don't run inside iframes
  const script = currentScript;
  if (!script) return;
  const projectSlug = script.getAttribute('data-project');
  if (!projectSlug) return;

  const scriptUrl = new URL(script.src);
  const UI_URL = scriptUrl.origin;
  const configuredApi = new URL(script.getAttribute('data-api-url') || UI_URL, UI_URL);
  if (!['https:', 'http:'].includes(configuredApi.protocol)) return;
  const API_URL = configuredApi.origin;

  const widgetUrl = `${UI_URL}/p/${encodeURIComponent(projectSlug)}?mode=widget`;
  
  console.log('Knowledge Bubble Chat Initializing...', { projectSlug, API_URL, UI_URL, origin: window.location.origin });

  // Default Bubble Config
  let bubbleColor = '#000000';
  let bubbleIconUrl = '';

  // Fetch Project Settings with Timeout
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000); // 3s timeout for brand config

    const res = await fetch(`${API_URL}/api/public/projects/${encodeURIComponent(projectSlug)}?t=${Date.now()}`, {
      headers: { 'Accept': 'application/json' },
      signal: controller.signal,
      cache: 'no-cache'
    });
    
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data.brandConfig && data.brandConfig.bubble) {
         if (data.brandConfig.bubble.enabled === false) {
            console.log('Knowledge Bubble Chat is disabled for this project.');
            return; // EXIT HERE
         }
         if (data.brandConfig.bubble.color) bubbleColor = data.brandConfig.bubble.color;
         if (data.brandConfig.bubble.iconUrl) bubbleIconUrl = data.brandConfig.bubble.iconUrl;
      }
    } else {
       // If project not found or error, we might want to hide it
       console.warn('Knowledge: Project config could not be verified. Hiding bubble.');
       return;
    }
  } catch (e) {
    console.warn('Knowledge: Bubble config fetch failed or timed out. Hiding bubble to respect potential "Disabled" state.', e.name === 'AbortError' ? 'Timeout' : e);
    return; // EXIT HERE if we can't confirm it should be ON
  }

  // Create Bubble Button
  const bubble = document.createElement('div');
  bubble.id = 'knowledge-bubble';
  
  const iconHtml = '<svg class="chat-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>';

  bubble.innerHTML = `
    <div style="position: fixed; bottom: 20px; right: 20px; width: 56px; height: 56px; background: #000; border-radius: 28px; display: flex; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 4px 15px rgba(0,0,0,0.2); z-index: 999999; transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);">
      ${iconHtml}
      <svg class="close-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display: none; transition: all 0.3s ease;">
        <line x1="18" y1="6" x2="6" y2="18"></line>
        <line x1="6" y1="6" x2="18" y2="18"></line>
      </svg>
    </div>
  `;
  document.body.appendChild(bubble);

  const bubbleCircle = bubble.querySelector('div');
  bubbleCircle.style.backgroundColor = bubbleColor;
  if (bubbleIconUrl) {
    try {
      const url = new URL(bubbleIconUrl, UI_URL);
      if (['https:', 'http:'].includes(url.protocol)) {
        const img = document.createElement('img');
        img.className = 'chat-icon'; img.alt = 'Chat'; img.src = url.href;
        img.style.cssText = 'width:24px;height:24px;object-fit:contain;border-radius:4px';
        bubble.querySelector('.chat-icon').replaceWith(img);
      }
    } catch {}
  }
  const chatIcon = bubble.querySelector('.chat-icon');
  const closeIcon = bubble.querySelector('.close-icon');

  bubbleCircle.onmouseover = () => { bubbleCircle.style.transform = 'scale(1.1)'; };
  bubbleCircle.onmouseout = () => { bubbleCircle.style.transform = 'scale(1)'; };

  // Create Iframe Container
  const container = document.createElement('div');
  container.id = 'knowledge-widget-container';
  container.style.display = 'none';
  container.style.position = 'fixed';
  container.style.bottom = '90px';
  container.style.right = '20px';
  container.style.width = '400px';
  container.style.height = '600px';
  container.style.maxWidth = '90vw';
  container.style.maxHeight = '80vh';
  container.style.borderRadius = '20px';
  container.style.overflow = 'hidden';
  container.style.boxShadow = '0 12px 48px rgba(0,0,0,0.2)';
  container.style.zIndex = '999999';
  container.style.opacity = '0';
  container.style.transform = 'translateY(20px)';
  container.style.transition = 'all 0.3s ease';
  const iframe = document.createElement('iframe');
  iframe.src = widgetUrl;
  iframe.style.cssText = 'width:100%;height:100%;border:none';
  container.appendChild(iframe);
  document.body.appendChild(container);

  let isOpen = false;
  bubble.onclick = () => {
    isOpen = !isOpen;
    if (isOpen) {
      container.style.display = 'block';
      setTimeout(() => {
        container.style.opacity = '1';
        container.style.transform = 'translateY(0)';
      }, 10);
      chatIcon.style.display = 'none';
      closeIcon.style.display = 'block';
    } else {
      container.style.opacity = '0';
      container.style.transform = 'translateY(20px)';
      setTimeout(() => {
        container.style.display = 'none';
      }, 300);
      chatIcon.style.display = 'block';
      closeIcon.style.display = 'none';
    }
  };

  window.addEventListener('message', (event) => {
    if (event.data === 'close-knowledge-widget' && isOpen) {
       bubble.click();
    }
  });
})();
