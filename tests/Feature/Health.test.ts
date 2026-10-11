import { config, DiagnosingHealth, Event } from '@orieljs/framework'
import { test } from 'vitest'
import { TestCase } from '../TestCase'

const t = TestCase.boot()

test('/up answers 200 "Application up" while the database answers', async () => {
  ;(await t.get('/up')).assertOk().assertSee('<h1>Application up</h1>', false)
})

test('/up answers 500 "Application experiencing problems" when the database is unreachable, and hides why', async () => {
  config({
    'app.debug': false,
    'database.connections.unreachable': { driver: 'sqlite', database: '/nonexistent/oriel/database.sqlite' },
    'database.default': 'unreachable',
  })

  ;(await t.get('/up'))
    .assertStatus(500)
    .assertSee('<h1>Application experiencing problems</h1>', false)
    .assertDontSee('Connection: unreachable')
    .assertDontSee('select 1')
})

test('the check is a listener the app discovers in app/Listeners', async () => {
  Event.fake().assertListening(DiagnosingHealth)
})
