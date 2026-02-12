import { describe, it, expect, beforeEach } from 'vitest'
import type { Wiki } from '../types'
import { createWiki } from './wiki'

describe('Edge Cases & Error Handling', () => {
  let wiki: Wiki

  beforeEach(() => {
    wiki = createWiki()
  })

  describe('Self-Referential Links', () => {
    it('page can link to itself: [[Self]] in page Self', async () => {
      const page = await wiki.createPage({ title: 'Self', content: '[[Self]]' })
      const links = wiki.getLinks(page.id)
      expect(links).toContain('Self')
    })

    it('self-link appears in getLinks()', async () => {
      const page = await wiki.createPage({ title: 'Self', content: '[[Self]]' })
      expect(wiki.getLinks(page.id)).toContain('Self')
    })

    it('self-link appears in getBacklinks()', async () => {
      const page = await wiki.createPage({ title: 'Self', content: '[[Self]]' })
      expect(wiki.getBacklinks(page.id)).toContain(page.id)
    })

    it('page with only self-link is NOT an orphan', async () => {
      const page = await wiki.createPage({ title: 'Self', content: '[[Self]]' })
      expect(wiki.getOrphans().some(p => p.id === page.id)).toBe(false)
    })
  })

  describe('Circular References', () => {
    it('A links to B, B links to A: both have backlinks', async () => {
      await wiki.createPage({ title: 'A', content: '[[B]]' })
      await wiki.createPage({ title: 'B', content: '[[A]]' })
      expect(wiki.getBacklinks('a')).toContain('b')
      expect(wiki.getBacklinks('b')).toContain('a')
    })

    it('A → B → C → A: circular chain works correctly', async () => {
      await wiki.createPage({ title: 'A', content: '[[B]]' })
      await wiki.createPage({ title: 'B', content: '[[C]]' })
      await wiki.createPage({ title: 'C', content: '[[A]]' })
      expect(wiki.getBacklinks('a')).toContain('c')
      expect(wiki.getBacklinks('b')).toContain('a')
      expect(wiki.getBacklinks('c')).toContain('b')
    })

    it('getConnectedPages handles cycles without infinite loop', async () => {
      await wiki.createPage({ title: 'A', content: '[[B]]' })
      await wiki.createPage({ title: 'B', content: '[[A]]' })
      const connected = wiki.getConnectedPages('a', 100)
      expect(connected.some(p => p.id === 'a')).toBe(true)
      expect(connected.some(p => p.id === 'b')).toBe(true)
    })

    it('getGraph correctly represents cycles', async () => {
      await wiki.createPage({ title: 'A', content: '[[B]]' })
      await wiki.createPage({ title: 'B', content: '[[A]]' })
      const graph = wiki.getGraph()
      expect(graph['a']).toContain('b')
      expect(graph['b']).toContain('a')
    })
  })

  describe('Large Content', () => {
    it('handles content with 100+ links', async () => {
      const links = Array.from({ length: 100 }, (_, i) => `[[Link${i}]]`).join(' ')
      const page = await wiki.createPage({ title: 'Many Links', content: links })
      const extracted = wiki.getLinks(page.id)
      expect(extracted).toContain('Link0')
      expect(extracted).toContain('Link50')
      expect(extracted).toContain('Link99')
      const linkItems = extracted.filter(l => l.startsWith('Link'))
      expect(linkItems[0]).toBe('Link0')
      expect(linkItems[99]).toBe('Link99')
    })

    it('handles content with 1MB+ text', async () => {
      const largeContent = 'A'.repeat(1024 * 1024)
      const page = await wiki.createPage({ title: 'Large', content: largeContent })
      expect(page.content.length).toBeGreaterThanOrEqual(1024 * 1024)
    })

    it('handles wiki with 10,000+ pages (performance test)', async () => {
      const promises = []
      for (let i = 0; i < 10000; i++) {
        promises.push(wiki.createPage({ title: `Page${i}` }))
      }
      await Promise.all(promises)
      expect(wiki.listPages().length).toBeGreaterThanOrEqual(10000)
    }, 30000)
  })

  describe('Empty/Minimal States', () => {
    it('empty content is valid', async () => {
      const page = await wiki.createPage({ title: 'Empty', content: '' })
      expect(page.content).toBe('')
    })

    it('content with only whitespace is valid', async () => {
      const page = await wiki.createPage({ title: 'Whitespace', content: '   \n\n  ' })
      expect(page.content).toBe('   \n\n  ')
    })

    it('content with only links: [[A]] [[B]] [[C]]', async () => {
      const page = await wiki.createPage({ title: 'Links Only', content: '[[A]] [[B]] [[C]]' })
      const links = wiki.getLinks(page.id)
      expect(links).toContain('A')
      expect(links).toContain('B')
      expect(links).toContain('C')
    })

    it('single page wiki works for all operations', async () => {
      const page = await wiki.createPage({ title: 'Only Page' })
      expect(wiki.listPages()[0]?.id).toBe(page.id)
      expect(wiki.getPage(page.id)?.title).toBe('Only Page')
      expect(wiki.getOrphans()[0]?.id).toBe(page.id)
      expect(wiki.getGraph()).toHaveProperty(page.id, [])
    })
  })

  describe('Unicode & International', () => {
    it('unicode in titles: 日本語タイトル', async () => {
      const page = await wiki.createPage({ title: '日本語タイトル' })
      expect(page.title).toBe('日本語タイトル')
    })

    it('unicode in content with links: Visit [[東京]]', async () => {
      const page = await wiki.createPage({ title: 'Test', content: 'Visit [[東京]]' })
      const links = wiki.getLinks(page.id)
      expect(links).toContain('東京')
    })

    it('RTL text in content', async () => {
      const page = await wiki.createPage({ title: 'Test', content: 'مرحبا بك' })
      expect(page.content).toContain('مرحبا')
    })

    it('emoji in titles (stripped from ID, preserved in title)', async () => {
      const page = await wiki.createPage({ title: 'Hello 🌍' })
      expect(page.title).toContain('🌍')
      expect(page.id).not.toContain('🌍')
    })

    it('mixed scripts in single page', async () => {
      const page = await wiki.createPage({
        title: 'Mixed',
        content: 'English 日本語 العربية Русский',
      })
      expect(page.content).toBe('English 日本語 العربية Русский')
    })
  })

  describe('Special Characters', () => {
    it('HTML entities in content are preserved: &amp;', async () => {
      const page = await wiki.createPage({ title: 'Test', content: 'A &amp; B' })
      expect(page.content).toContain('&amp;')
    })

    it('markdown syntax in content is preserved', async () => {
      const page = await wiki.createPage({ title: 'Test', content: '# Header\n**bold**' })
      expect(page.content).toContain('# Header')
      expect(page.content).toContain('**bold**')
    })

    it('backslashes in content: path\\to\\file', async () => {
      const page = await wiki.createPage({ title: 'Test', content: 'path\\to\\file' })
      expect(page.content).toContain('\\')
    })

    it('quotes in titles: The "Great" War', async () => {
      const page = await wiki.createPage({ title: 'The "Great" War' })
      expect(page.title).toContain('"')
    })

    it('apostrophes: Aldric\'s Kingdom', async () => {
      const page = await wiki.createPage({ title: "Aldric's Kingdom" })
      expect(page.title).toContain("'")
    })
  })

  describe('Malformed Input', () => {
    it('unclosed wiki link: [[Missing end - no link extracted, no error', async () => {
      const page = await wiki.createPage({ title: 'Test', content: '[[Missing end' })
      expect(wiki.getLinks(page.id).every(() => false)).toBe(true)
    })

    it('only opening brackets: [[ - no link extracted, no error', async () => {
      const page = await wiki.createPage({ title: 'Test', content: '[[' })
      expect(wiki.getLinks(page.id).every(() => false)).toBe(true)
    })

    it('mismatched brackets: [[Text] - no link extracted, no error', async () => {
      const page = await wiki.createPage({ title: 'Test', content: '[[Text]' })
      expect(wiki.getLinks(page.id).every(() => false)).toBe(true)
    })

    it('empty brackets: [[]] - no link extracted, no error', async () => {
      const page = await wiki.createPage({ title: 'Test', content: '[[]]' })
      expect(wiki.getLinks(page.id).every(() => false)).toBe(true)
    })

    it('null bytes in content: handled gracefully', async () => {
      const page = await wiki.createPage({ title: 'Test', content: 'test\x00null' })
      expect(page.content).toBe('test\x00null')
    })
  })

  describe('Async Behavior', () => {
    it('createPage returns Promise<WikiPage>', async () => {
      const promise = wiki.createPage({ title: 'Test' })
      expect(promise).toBeInstanceOf(Promise)
      const page = await promise
      expect(page.id).toBe('test')
    })

    it('getPage returns WikiPage | undefined (sync)', async () => {
      const page = await wiki.createPage({ title: 'Test' })
      const result = wiki.getPage(page.id)
      expect(result?.title).toBe('Test')
    })

    it('listPages returns WikiPage[] (sync, from cache)', async () => {
      await wiki.createPage({ title: 'Test' })
      const result = wiki.listPages()
      expect(result[0]?.title).toBe('Test')
    })

    it('search returns WikiPage[] (sync)', async () => {
      await wiki.createPage({ title: 'Test' })
      const result = wiki.search('Test')
      expect(result[0]?.title).toBe('Test')
    })

    it('getLinks returns string[] (sync)', async () => {
      const page = await wiki.createPage({ title: 'Test', content: '[[Link]]' })
      const result = wiki.getLinks(page.id)
      expect(result).toContain('Link')
    })
  })

  describe('Concurrency Considerations', () => {
    it('rapid sequential creates work correctly', async () => {
      await wiki.createPage({ title: 'Page1' })
      await wiki.createPage({ title: 'Page2' })
      await wiki.createPage({ title: 'Page3' })
      const pages = wiki.listPages()
      expect(pages.some(p => p.title === 'Page1')).toBe(true)
      expect(pages.some(p => p.title === 'Page2')).toBe(true)
      expect(pages.some(p => p.title === 'Page3')).toBe(true)
    })

    it('rapid sequential updates to same page work correctly', async () => {
      const page = await wiki.createPage({ title: 'Test' })
      await wiki.updatePage(page.id, { content: 'Update 1' })
      await wiki.updatePage(page.id, { content: 'Update 2' })
      await wiki.updatePage(page.id, { content: 'Update 3' })
      const final = wiki.getPage(page.id)
      expect(final?.content).toBe('Update 3')
    })

    it('create then immediate update works', async () => {
      const page = await wiki.createPage({ title: 'Test' })
      const updated = await wiki.updatePage(page.id, { content: 'Updated' })
      expect(updated.content).toBe('Updated')
    })

    it('create then immediate delete works', async () => {
      const page = await wiki.createPage({ title: 'Test' })
      expect(wiki.getPage(page.id)?.title).toBe('Test')
      await wiki.deletePage(page.id)
      expect(wiki.getPage(page.id)).toBe(undefined)
    })

    it('concurrent creates of different pages work', async () => {
      const promises = [
        wiki.createPage({ title: 'Page1' }),
        wiki.createPage({ title: 'Page2' }),
        wiki.createPage({ title: 'Page3' }),
      ]
      await Promise.all(promises)
      const pages = wiki.listPages()
      expect(pages.some(p => p.title === 'Page1')).toBe(true)
      expect(pages.some(p => p.title === 'Page2')).toBe(true)
      expect(pages.some(p => p.title === 'Page3')).toBe(true)
    })
  })
})
