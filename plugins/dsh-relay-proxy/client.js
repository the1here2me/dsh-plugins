/**
 * 中转代理（Relay Proxy）— Settings page.
 * Registers one settings.section, uses React from the module table and talks
 * only to this bundle's authenticated Host route on the same origin.
 */
window.__ModuleLoader__.load({
  id: 'dsh-relay-proxy',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useRef, useState } = React
    const NS = 'relayProxy'
    const API = '/__dsh-relay-proxy-settings'

    const zh = {
      nav: '中转代理',
      title: '中转代理',
      intro: '由你填写官网地址和 API 地址。只对实际 baseURL 与 API 地址匹配的中转返回 usage 做修正；不请求官网地址，也不改变其他 provider 或模型。',
      serviceTitle: '本地中转服务',
      serviceHint: '仅监听本机回环地址；DSH 或插件启动时自动开启，插件停用、卸载或 DSH 退出时自动停止，不注册系统服务，也不在插件目录外留文件。',
      serviceRunning: '运行中',
      serviceStopped: '已停止',
      serviceBusy: '处理中…',
      serviceStart: '启动服务',
      serviceStop: '停止服务',
      serviceDelete: '删除服务',
      serviceDeleteHint: '删除会停止服务并关闭随 DSH 自动启动，插件目录之外没有残留。',
      serviceStoppedWarning: '服务已停止；如果 DSH 模型地址指向本机端口，请重新启动服务或把模型地址恢复为上游地址。',
      portLabel: '本地服务端口',
      portHelp: '默认 18900，可改为 1024–65535。服务运行中端口已锁定：请先停止服务，再修改端口保存并启动；同时把 DSH 模型的请求地址改成相同端口。',
      adapterLabel: '转发适配协议',
      adapterHelp: 'Anthropic（Messages）适合 api: anthropic-messages，baseURL 填本地服务根地址；OpenAI（Chat Completions）适合 api: openai-completions，baseURL 可填根地址或加 /v1。切换模式会重启本地服务；DSH 模型 provider 的 api 与 baseURL 需使用对应格式。',
      adapterAnthropic: 'Anthropic（Messages）',
      adapterOpenai: 'OpenAI（Chat Completions）',
      privacy: '两个地址只保存在本机 DSH profile，不会写入插件源码；留空两项即可停用。',
      websiteLabel: '官网地址',
      apiLabel: 'API 地址',
      websitePlaceholder: '请输入完整官网地址',
      apiPlaceholder: '请输入完整 API 地址',
      helper: '官网地址仅作本地标识与核对，不参与请求；API 地址用于匹配 DSH provider 的 baseURL，协议、域名和有效端口必须一致。',
      protocol: '两项都需填写完整网址（包含协议，不含账号密码）；只填一项不能保存。',
      loading: '正在读取设置…',
      loadError: '读取设置失败',
      retry: '重试',
      save: '保存',
      saving: '保存中…',
      clear: '清空',
      dirty: '有未保存的修改',
      saved: '设置已保存，即时生效。',
      disabled: '当前未启用：官网地址和 API 地址均为空。',
      active: '当前已启用，匹配的 provider 数量：',
      unmatched: '已保存，但当前没有 provider 的 baseURL 与 API 地址匹配，因此不会处理任何路由。',
      localActive: '本地服务模式：正在处理指向本地端口的 provider 数量：',
      localStopped: '有 provider 指向本地端口，但本地服务未运行；请启动服务或恢复上游地址。',
      directActive: '直连兼容模式：匹配 API 地址的 provider 数量：',
      noRoute: '未匹配任何处理路径：请启动本地服务并把模型请求地址改为本地，或把 provider 的 baseURL 设置为 API 地址。',
      saveError: '保存失败',
    }

    const en = {
      nav: 'Relay proxy',
      title: 'Relay proxy',
      intro: 'Enter both the official website address and the API address yourself. Only returned usage from a relay whose live baseURL matches the API address is normalized. The website is never requested, and other providers or models are untouched.',
      serviceTitle: 'Local relay service',
      serviceHint: 'Listens on loopback only. Starts with DSH or the plugin and stops when the plugin unloads or DSH exits. No Windows service or out-of-plugin files are registered.',
      serviceRunning: 'Running',
      serviceStopped: 'Stopped',
      serviceBusy: 'Working…',
      serviceStart: 'Start service',
      serviceStop: 'Stop service',
      serviceDelete: 'Delete service',
      serviceDeleteHint: 'Delete stops the service and disables auto-start. Nothing remains outside the plugin directory.',
      serviceStoppedWarning: 'Service is stopped. If the DSH model address points at the local port, start the service again or restore the upstream address.',
      portLabel: 'Local service port',
      portHelp: 'Default 18900; choose any integer from 1024 to 65535. The port is locked while running: stop the service first, save the new port, then start it and update the DSH model address to the same port.',
      adapterLabel: 'Relay protocol adapter',
      adapterHelp: 'Anthropic (Messages) matches api: anthropic-messages with the local service root as baseURL. OpenAI (Chat Completions) matches api: openai-completions; baseURL may be the root or end in /v1. Changing the adapter restarts the local service. Keep the DSH model provider api and baseURL in the matching format.',
      adapterAnthropic: 'Anthropic (Messages)',
      adapterOpenai: 'OpenAI (Chat Completions)',
      privacy: 'Both addresses are stored only in this local DSH profile and never in plugin source. Leave both empty to disable.',
      websiteLabel: 'Official website address',
      apiLabel: 'API address',
      websitePlaceholder: 'Enter the full official website address',
      apiPlaceholder: 'Enter the full API address',
      helper: 'The website address is local identification only and is never requested. The API address selects DSH providers by their live baseURL; scheme, hostname, and effective port must match.',
      protocol: 'Enter a complete address with its scheme and no embedded credentials for both fields. One field alone cannot be saved.',
      loading: 'Loading settings…',
      loadError: 'Could not load settings',
      retry: 'Retry',
      save: 'Save',
      saving: 'Saving…',
      clear: 'Clear',
      dirty: 'Unsaved changes',
      saved: 'Settings saved and applied immediately.',
      disabled: 'Currently disabled: both address fields are empty.',
      active: 'Currently active. Matching providers: ',
      unmatched: 'Saved, but no provider baseURL currently matches the API address, so no route will be processed.',
      localActive: 'Local service mode. Providers pointing at the local relay: ',
      localStopped: 'A provider points at the local port, but the local service is not running. Start it or restore the upstream address.',
      directActive: 'Direct compatibility mode. Providers matching the API address: ',
      noRoute: 'No processing route matched. Start the local service and point the model request address at it, or set the provider baseURL to the API address.',
      saveError: 'Save failed',
    }

    const dictionaries = { zh, en, ja: en, es: en, fr: en, de: en, ru: en, pt: en }

    const CSS = `
.rp-page{display:flex;flex-direction:column;gap:18px;width:100%;max-width:760px;min-width:0;padding:8px 0;box-sizing:border-box;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px}
.rp-page *{box-sizing:border-box}
.rp-title{margin:0;font-size:18px;line-height:26px;font-weight:600}
.rp-intro{margin:0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:21px}
.rp-card{display:flex;flex-direction:column;gap:12px;padding:16px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-1);min-width:0}
.rp-field{display:flex;flex-direction:column;gap:6px;min-width:0}
.rp-label{font-weight:600;color:var(--dsw-alias-label-primary)}
.rp-input{width:100%;height:36px;padding:0 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;outline:none}
.rp-input::placeholder{color:var(--dsw-alias-label-secondary);opacity:.75}
.rp-input:focus-visible{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent)}
.rp-input:disabled{opacity:.6;cursor:not-allowed}
.rp-helper,.rp-privacy,.rp-dirty{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:19px}
.rp-dirty{color:var(--dsw-alias-state-warn-primary)}
.rp-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.rp-btn{display:inline-flex;align-items:center;justify-content:center;min-height:30px;padding:4px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;cursor:pointer}
.rp-btn:hover:not(:disabled){opacity:0.82}
.rp-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.rp-btn:disabled{opacity:.45;cursor:not-allowed}
.rp-btn-primary{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);font-weight:600}
.rp-status{margin:0;padding:10px 12px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:19px;overflow-wrap:anywhere}
.rp-status-active{color:var(--dsw-alias-state-success-primary)}
.rp-status-warn{color:var(--dsw-alias-state-warn-primary)}
.rp-status-error{color:var(--dsw-alias-state-warn-primary)}
@media (max-width:520px){.rp-page{gap:14px}.rp-card{padding:12px}}
`

    async function request(subpath, init) {
      const options = { credentials: 'same-origin', cache: 'no-store', ...(init ?? {}) }
      const headers = { Accept: 'application/json' }
      if (options.body !== undefined) headers['Content-Type'] = 'application/json'
      options.headers = { ...headers, ...(options.headers ?? {}) }
      let response
      try {
        response = await fetch(API + subpath, options)
      } catch (error) {
        throw new Error(error instanceof Error ? error.message : String(error))
      }
      const text = await response.text()
      let data
      try {
        data = text.length > 0 ? JSON.parse(text) : {}
      } catch {
        throw new Error(`HTTP ${response.status}`)
      }
      if (!response.ok || data?.ok === false) throw new Error(data?.error || `HTTP ${response.status}`)
      return data
    }

    function Page(props) {
      const t = props.t
      const [website, setWebsite] = useState('')
      const [api, setApi] = useState('')
      const [port, setPort] = useState('18900')
      const [protocol, setProtocol] = useState('anthropic')
      const [savedWebsite, setSavedWebsite] = useState('')
      const [savedApi, setSavedApi] = useState('')
      const [savedPort, setSavedPort] = useState('18900')
      const [savedProtocol, setSavedProtocol] = useState('anthropic')
      const [matchedProviders, setMatchedProviders] = useState(null)
      const [localProviders, setLocalProviders] = useState(0)
      const [service, setService] = useState(null)
      const [serviceBusy, setServiceBusy] = useState('')
      const [loading, setLoading] = useState(true)
      const [loadError, setLoadError] = useState(null)
      const [busy, setBusy] = useState(false)
      const [saveError, setSaveError] = useState(null)
      const [notice, setNotice] = useState(null)
      const mounted = useRef(true)

      const applyState = useCallback(data => {
        const nextWebsite = typeof data.websiteUrl === 'string' ? data.websiteUrl : ''
        const nextApi = typeof data.apiUrl === 'string' ? data.apiUrl : ''
        const nextPort = Number.isInteger(data.servicePort) ? String(data.servicePort) : '18900'
        const nextProtocol = data.protocol === 'openai' ? 'openai' : 'anthropic'
        setWebsite(nextWebsite)
        setApi(nextApi)
        setPort(nextPort)
        setProtocol(nextProtocol)
        setSavedWebsite(nextWebsite)
        setSavedApi(nextApi)
        setSavedPort(nextPort)
        setSavedProtocol(nextProtocol)
        setMatchedProviders(typeof data.matchedProviders === 'number' ? data.matchedProviders : null)
        setLocalProviders(typeof data.localProviders === 'number' ? data.localProviders : 0)
        setService(data.service ?? null)
      }, [])

      const load = useCallback(async () => {
        setLoading(true)
        setLoadError(null)
        try {
          const data = await request('/state')
          if (mounted.current) applyState(data)
        } catch (error) {
          if (mounted.current) setLoadError(error instanceof Error ? error.message : String(error))
        } finally {
          if (mounted.current) setLoading(false)
        }
      }, [applyState])

      useEffect(() => {
        mounted.current = true
        void load()
        const timer = setInterval(async () => {
          try { const data = await request('/state'); if (mounted.current) { setService(data.service ?? null); setLocalProviders(typeof data.localProviders === 'number' ? data.localProviders : 0) } } catch { /* keep last known state */ }
        }, 1500)
        return () => { mounted.current = false; clearInterval(timer) }
      }, [load])

      const dirty = website.trim() !== savedWebsite.trim() || api.trim() !== savedApi.trim() || port.trim() !== savedPort.trim() || protocol !== savedProtocol
      const clearFeedback = () => { setNotice(null); setSaveError(null) }

      const save = useCallback(async event => {
        event.preventDefault()
        if (busy || !dirty) return
        setBusy(true)
        setSaveError(null)
        setNotice(null)
        try {
          const data = await request('/settings', { method: 'POST', body: JSON.stringify({ websiteUrl: website.trim(), apiUrl: api.trim(), servicePort: Number(port.trim()), protocol }) })
          if (!mounted.current) return
          applyState(data)
          setNotice(t('saved'))
        } catch (error) {
          if (mounted.current) setSaveError(error instanceof Error ? error.message : String(error))
        } finally {
          if (mounted.current) setBusy(false)
        }
      }, [api, applyState, busy, dirty, port, protocol, t, website])

      const serviceAction = useCallback(async action => {
        if (serviceBusy !== '') return
        setServiceBusy(action)
        setSaveError(null)
        setNotice(null)
        try {
          const result = await request('/service/' + action, { method: 'POST' })
          if (!mounted.current) return
          if (result.ok === false) setSaveError(result.error || 'service error')
          const data = await request('/state')
          if (mounted.current) { applyState(data); if (action === 'stop') setNotice(t('serviceStoppedWarning')) }
        } catch (error) {
          if (mounted.current) setSaveError(error instanceof Error ? error.message : String(error))
        } finally {
          if (mounted.current) setServiceBusy('')
        }
      }, [applyState, mounted, serviceBusy, t])

      if (loading) {
        return h('div', { className: 'rp-page', 'aria-busy': true },
          h('style', null, CSS),
          h('h2', { className: 'rp-title' }, t('title')),
          h('p', { className: 'rp-status', role: 'status' }, t('loading')))
      }

      if (loadError !== null) {
        return h('div', { className: 'rp-page' },
          h('style', null, CSS),
          h('h2', { className: 'rp-title' }, t('title')),
          h('p', { className: 'rp-status rp-status-error', role: 'alert' }, `${t('loadError')}：${loadError}`),
          h('div', { className: 'rp-actions' }, h('button', { type: 'button', className: 'rp-btn', onClick: () => void load() }, t('retry'))))
      }

      const enabled = savedWebsite.length > 0 || savedApi.length > 0
      const serviceRunning = service?.running === true
      const statusText = !enabled
        ? t('disabled')
        : localProviders > 0
          ? serviceRunning ? t('localActive') + String(localProviders) : t('localStopped')
          : (matchedProviders ?? 0) > 0
            ? t('directActive') + String(matchedProviders)
            : t('noRoute')
      const routeActive = enabled && (localProviders > 0 ? serviceRunning : (matchedProviders ?? 0) > 0)

      const field = (key, labelKey, value, setValue, placeholderKey) => h('div', { className: 'rp-field', key },
        h('label', { className: 'rp-label', htmlFor: `rp-${key}-url` }, t(labelKey)),
        h('input', {
          id: `rp-${key}-url`, name: key === 'website' ? 'websiteUrl' : 'apiUrl', className: 'rp-input', type: 'text', inputMode: 'url',
          autoComplete: 'off', spellCheck: false, placeholder: t(placeholderKey), value, disabled: busy,
          'aria-describedby': 'rp-address-helper rp-address-protocol rp-address-privacy',
          onChange: event => { setValue(event.target.value); clearFeedback() },
        }))

      return h('div', { className: 'rp-page' },
        h('style', null, CSS),
        h('h2', { className: 'rp-title' }, t('title')),
        h('p', { className: 'rp-intro' }, t('intro')),
        h('form', { className: 'rp-card', onSubmit: event => void save(event) },
          field('website', 'websiteLabel', website, setWebsite, 'websitePlaceholder'),
          field('api', 'apiLabel', api, setApi, 'apiPlaceholder'),
          h('div', { className: 'rp-field', key: 'protocol' },
            h('label', { className: 'rp-label', htmlFor: 'rp-adapter' }, t('adapterLabel')),
            h('select', { id: 'rp-adapter', name: 'protocol', className: 'rp-input', value: protocol, disabled: busy, onChange: event => { setProtocol(event.target.value === 'openai' ? 'openai' : 'anthropic'); clearFeedback() } },
              h('option', { value: 'anthropic' }, t('adapterAnthropic')),
              h('option', { value: 'openai' }, t('adapterOpenai'))),
            h('p', { className: 'rp-helper' }, t('adapterHelp'))),
          h('div', { className: 'rp-field', key: 'port' },
            h('label', { className: 'rp-label', htmlFor: 'rp-service-port' }, t('portLabel')),
            h('input', { id: 'rp-service-port', name: 'servicePort', className: 'rp-input', type: 'number', min: 1024, max: 65535, step: 1, value: port, disabled: busy || service?.running === true, title: service?.running === true ? t('portHelp') : undefined, onChange: event => { setPort(event.target.value); clearFeedback() } }),
            h('p', { className: 'rp-helper' }, t('portHelp'))),
          h('p', { id: 'rp-address-helper', className: 'rp-helper' }, t('helper')),
          h('p', { id: 'rp-address-protocol', className: 'rp-helper' }, t('protocol')),
          h('p', { id: 'rp-address-privacy', className: 'rp-privacy' }, t('privacy')),
          dirty ? h('p', { className: 'rp-dirty', role: 'status' }, t('dirty')) : null,
          h('div', { className: 'rp-actions' },
            h('button', { type: 'submit', className: 'rp-btn rp-btn-primary', disabled: busy || !dirty }, busy ? t('saving') : t('save')),
            h('button', { type: 'button', className: 'rp-btn', disabled: busy || (website.length === 0 && api.length === 0 && port === '18900' && protocol === 'anthropic'), onClick: () => { setWebsite(''); setApi(''); setPort('18900'); setProtocol('anthropic'); clearFeedback() } }, t('clear'))),
          saveError !== null ? h('p', { className: 'rp-status rp-status-error', role: 'alert' }, `${t('saveError')}：${saveError}`) : null,
          notice !== null ? h('p', { className: 'rp-status rp-status-active', role: 'status' }, notice) : null),
        h('p', { className: `rp-status${routeActive ? ' rp-status-active' : enabled ? ' rp-status-warn' : ''}`, role: 'status' }, statusText),
        h('div', { className: 'rp-card' },
          h('h3', { className: 'rp-service-title' }, t('serviceTitle')),
          h('p', { className: 'rp-helper' }, t('serviceHint')),
          h('p', { className: `rp-status${service?.running ? ' rp-status-active' : ' rp-status-warn'}`, role: 'status' },
            (service?.running ? t('serviceRunning') : t('serviceStopped')) + (service?.running ? ` · 127.0.0.1:${service.port} · PID ${service.pid}` : '')),
          service?.error ? h('p', { className: 'rp-status rp-status-error', role: 'alert' }, `${t('saveError')}：${service.error}`) : null,
          h('p', { className: 'rp-helper' }, t('serviceDeleteHint')),
          h('div', { className: 'rp-actions' },
            h('button', { type: 'button', className: 'rp-btn rp-btn-primary', disabled: serviceBusy !== '' || service?.running === true, onClick: () => void serviceAction('start') }, serviceBusy === 'start' ? t('serviceBusy') : t('serviceStart')),
            h('button', { type: 'button', className: 'rp-btn', disabled: serviceBusy !== '' || service?.running !== true, onClick: () => void serviceAction('stop') }, serviceBusy === 'stop' ? t('serviceBusy') : t('serviceStop')),
            h('button', { type: 'button', className: 'rp-btn', disabled: serviceBusy !== '' || (service?.running !== true && service?.enabled === false), onClick: () => void serviceAction('delete') }, serviceBusy === 'delete' ? t('serviceBusy') : t('serviceDelete')))))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, dictionaries))
        const t = ctx.locale.bind(NS)
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'relay-proxy',
          order: 85,
          label: () => t('nav'),
          locale: NS,
        }, Page))
      },
    }
  },
})
