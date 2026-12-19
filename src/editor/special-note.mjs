import MarkdownIt from 'markdown-it'

// The editor preview and the static build are the only producers of note HTML.
const markdown = new MarkdownIt({ html: false, breaks: true }).disable('image')
markdown.validateLink = url => /^https?:\/\//i.test(url)
markdown.renderer.rules.link_open = (tokens, index, options, env, renderer) => {
  tokens[index].attrSet('target', '_blank')
  tokens[index].attrSet('rel', 'noopener noreferrer')
  return renderer.renderToken(tokens, index, options)
}

export function renderSpecialNote(text) {
  return markdown.render(text).trim()
}
