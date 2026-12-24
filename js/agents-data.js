// 开源智能体页使用的服务商与模型。模型名按 2026-12-23 官方文档核对，仍允许用户改成自己账号可用的名称。
window.AGENT_PROVIDERS = [
  {
    id: "deepseek",
    name: "DeepSeek",
    hint: "在 DeepSeek 开放平台创建 API 密钥",
    models: [
      { id: "deepseek-flash", name: "deepseek-flash" },
      { id: "deepseek-v4-pro", name: "deepseek-v4-pro" }
    ]
  },
  {
    id: "openai",
    name: "OpenAI",
    hint: "在 OpenAI 平台创建 API 密钥",
    models: [
      { id: "gpt-6.3-astra", name: "gpt-6.3-astra" },
      { id: "gpt-6.2-sol", name: "gpt-6.2-sol" },
      { id: "gpt-6.1-terra", name: "gpt-6.1-terra" },
      { id: "gpt-6-luna", name: "gpt-6-luna" }
    ]
  },
  {
    id: "moonshot",
    name: "Kimi / 月之暗面",
    hint: "在 Kimi API 开放平台创建密钥，中国站接口",
    models: [
      { id: "kimi-k3.1-pro", name: "kimi-k3.1-pro" },
      { id: "kimi-k3.1-pro-highspeed", name: "kimi-k3.1-pro-highspeed" },
      { id: "kimi-k3", name: "kimi-k3" }
    ]
  },
  {
    id: "qwen",
    name: "千问 / 阿里云百炼",
    hint: "使用阿里云百炼的 OpenAI 兼容接口",
    models: [
      { id: "qwen3.8-max", name: "qwen3.8-max" },
      { id: "qwen3.8-flash", name: "qwen3.8-flash" },
      { id: "qwen-plus", name: "qwen-plus" },
      { id: "qwen-flash", name: "qwen-flash" }
    ]
  },
  {
    id: "grok",
    name: "Grok / xAI",
    hint: "在 Grok 控制台创建 API 密钥",
    models: [{ id: "grok-4.7", name: "grok-4.7" }]
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    hint: "一把密钥可切换多家模型，模型名以 OpenRouter 列表为准",
    models: [
      { id: "deepseek/deepseek-v4-pro", name: "deepseek/deepseek-v4-pro" },
      { id: "openai/gpt-6.3-astra", name: "openai/gpt-6.3-astra" },
      { id: "qwen/qwen3.8-max", name: "qwen/qwen3.8-max" }
    ]
  },
  {
    id: "custom",
    name: "自定义 OpenAI 兼容接口",
    hint: "填写公网 HTTPS 地址，例如 https://example.com/v1",
    models: [{ id: "custom-model", name: "自定义模型名" }]
  }
];
