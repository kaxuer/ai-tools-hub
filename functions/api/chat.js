// functions/api/chat.js
// Handles POST /api/chat

export async function onRequestPost({ request, env }) {
  if (!env.XAI_API_KEY) {
    return Response.json({ error: "AI 服务尚未配置（缺少 XAI_API_KEY）" }, { status: 503 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "无效请求" }, { status: 400 });
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (!messages.length) {
    return Response.json({ error: "缺少消息" }, { status: 400 });
  }

  const system = {
    role: "system",
    content: `你是 AI/HUB 的学习助手，面向亚洲用户。
回答时：
- 优先使用中文
- 结合网站已有工具（DeepSeek、Kimi、剪映、Cursor、即梦、可灵等）给出具体建议
- 鼓励用户自己动手试，而不是只给答案
- 提示词相关问题时，给出可直接复制的示例
- 保持简洁、实用、友好
- 如果不确定地区可用性，建议用户查官网或本站说明`
  };

  const payload = {
    model: "grok-4",
    messages: [system, ...messages.slice(-12)],
    temperature: 0.7,
    max_tokens: 1024
  };

  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${env.XAI_API_KEY}`
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("xAI error", res.status, errText);
    return Response.json({ error: "AI 服务暂时不可用" }, { status: 502 });
  }

  const data = await res.json();
  const reply = data.choices?.[0]?.message?.content || "没有生成内容";

  return Response.json({ reply });
}
