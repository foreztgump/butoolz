import { CONSENT_BOOTSTRAP_SCRIPT, GA_MEASUREMENT_ID } from './consent'

const DENIED_BY_DEFAULT = [
  'consent',
  'default',
  {
    ad_storage: 'denied',
    analytics_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  },
]
const GRANTED_UPDATE = ['consent', 'update', { ad_storage: 'granted', analytics_storage: 'granted' }]
const PAGE_VIEW = [
  ['js', expect.any(Date)],
  ['config', GA_MEASUREMENT_ID],
]

function runBootstrap(cookie: string): unknown[][] {
  const fakeWindow: { dataLayer?: ArrayLike<unknown>[] } = {}
  new Function('window', 'document', CONSENT_BOOTSTRAP_SCRIPT)(fakeWindow, { cookie })
  return (fakeWindow.dataLayer ?? []).map((entry) => Array.from(entry))
}

describe('consent bootstrap script', () => {
  it.each([
    ['no cookie', ''],
    ['a saved Decline', 'userConsent=false'],
    ['an unrelated cookie ending in userConsent', 'xuserConsent=true'],
  ])('keeps consent denied with %s', (_case, cookie) => {
    const entries = runBootstrap(cookie)

    expect(entries).toEqual([DENIED_BY_DEFAULT, ...PAGE_VIEW])
  })

  it('grants a saved Accept before the first page view', () => {
    const cookie = 'theme=dark; userConsent=true'

    const entries = runBootstrap(cookie)

    expect(entries).toEqual([DENIED_BY_DEFAULT, GRANTED_UPDATE, ...PAGE_VIEW])
  })
})
