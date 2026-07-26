// src/services/ai.js

export async function generateTitle(content) {

  if (!content.trim()) {
    return "";
  }

  // Simple title generation without AI
  const words = content.trim().split(" ");

  const title = words.slice(0, 5).join(" ");

  return title;
}