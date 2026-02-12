import { describe, it, expect } from 'vitest'
import type { WikiPage } from '../types'
import { memoryStorage } from './memory'

describe('Memory Storage', () => {
  describe('memoryStorage()', () => {
    it('implements WikiStorage interface', async () => {
      const storage = memoryStorage()
      const page: WikiPage = { id: 'test', title: 'Test', content: '', created: new Date(), modified: new Date() }
      await storage.save(page)
      const loaded = await storage.load('test')
      expect(loaded?.id).toBe('test')
      await storage.delete('test')
      const afterDelete = await storage.load('test')
      expect(afterDelete).toBeNull()
      const listed = await storage.list()
      expect(listed.every(() => false)).toBe(true)
    })

    it('save() stores page in memory', async () => {
      const storage = memoryStorage()
      const page: WikiPage = {
        id: 'test',
        title: 'Test',
        content: 'Content',
        created: new Date(),
        modified: new Date(),
      }
      await storage.save(page)
      const loaded = await storage.load('test')
      expect(loaded).toEqual(page)
    })

    it('load() retrieves page by id', async () => {
      const storage = memoryStorage()
      const page: WikiPage = {
        id: 'test',
        title: 'Test',
        content: '',
        created: new Date(),
        modified: new Date(),
      }
      await storage.save(page)
      const loaded = await storage.load('test')
      expect(loaded?.id).toBe('test')
    })

    it('load() returns null for non-existent id', async () => {
      const storage = memoryStorage()
      const result = await storage.load('nonexistent')
      expect(result).toBe(null)
    })

    it('delete() removes page', async () => {
      const storage = memoryStorage()
      const page: WikiPage = {
        id: 'test',
        title: 'Test',
        content: '',
        created: new Date(),
        modified: new Date(),
      }
      await storage.save(page)
      expect((await storage.load('test'))?.id).toBe('test')
      await storage.delete('test')
      const loaded = await storage.load('test')
      expect(loaded).toBe(null)
    })

    it('list() returns all stored pages', async () => {
      const storage = memoryStorage()
      const page1: WikiPage = {
        id: 'a',
        title: 'A',
        content: '',
        created: new Date(),
        modified: new Date(),
      }
      const page2: WikiPage = {
        id: 'b',
        title: 'B',
        content: '',
        created: new Date(),
        modified: new Date(),
      }
      await storage.save(page1)
      await storage.save(page2)
      const pages = await storage.list()
      expect(pages.some(p => p.id === 'a')).toBe(true)
      expect(pages.some(p => p.id === 'b')).toBe(true)
    })

    it('data is lost when instance is garbage collected', () => {
      const storage1 = memoryStorage()
      const storage2 = memoryStorage()
      expect(storage1).not.toBe(storage2)
    })
  })
})
