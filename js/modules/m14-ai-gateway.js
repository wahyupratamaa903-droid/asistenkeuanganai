(function() {
  async function callServerGateway(messages, isVision = false, maxTokens = 700) {
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, isVision, max_tokens: maxTokens })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.content) {
      window.__finaiGatewayMode = 'server';
      return data.content;
    }
    throw new Error(data.error || `HTTP_${res.status}`);
  }

  window.addEventListener('DOMContentLoaded', () => {
    if (typeof window.callMultiProviderAI === 'function' && !window.callMultiProviderAI.__m14) {
      const origCall = window.callMultiProviderAI;
      const wrappedCall = async function(messages, isVision = false) {
        try {
          return await callServerGateway(messages, isVision, 700);
        } catch (err) {
          window.__finaiGatewayMode = 'client-fallback';
          return await origCall.call(this, messages, isVision);
        }
      };
      wrappedCall.__m14 = true;
      window.callMultiProviderAI = wrappedCall;
    }

    if (typeof window.finaiCallLLM === 'function' && !window.finaiCallLLM.__m14) {
      const origLLM = window.finaiCallLLM;
      const wrappedLLM = async function(promptOrMessages, sysPrompt) {
        const msgs = Array.isArray(promptOrMessages)
          ? promptOrMessages
          : [
              ...(sysPrompt ? [{ role: 'system', content: sysPrompt }] : []),
              { role: 'user', content: String(promptOrMessages || '') }
            ];
        try {
          return await callServerGateway(msgs, false, 800);
        } catch (err) {
          return await origLLM.apply(this, arguments);
        }
      };
      wrappedLLM.__m14 = true;
      window.finaiCallLLM = wrappedLLM;
    }
  });
})();
