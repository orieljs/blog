import { facade } from '@orieljs/framework'
import { FilesystemManager } from '@orieljs/framework/contracts'

/**
 * `Storage.disk('public')`, typed. The framework's own Storage facade has the same binding (and Storage.fake() swaps
 * it for both), but its published declarations don't carry the disk methods yet.
 */
export const Storage = facade(FilesystemManager)
