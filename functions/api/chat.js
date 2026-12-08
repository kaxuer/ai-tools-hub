// functions/api/chat.js  — supports text + image (vision)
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
回答时优先使用中文，结合网站工具（DeepSeek、Kimi、剪映、Cursor、即梦、可灵等）给出具体建议。
用户可能上传文本文件或图片：
- 文本文件：帮助总结、改写、提取要点、生成提示词
- 图片：描述内容、回答问题、提取文字、给出改进建议
保持简洁、实用、友好。`
  };

  const payload = {
    model: "grok-4",
    messages: [system, ...messages.slice(-10)],
    temperature: 0.7,
    max_tokens: 1500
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
