import { useLayoutEffect, useRef, useState } from 'react'
import { CopyBlock } from '../src/guide/CopyBlock'
import { Button, Notice, Icon, Link } from '@douglas-agent/kijun'
import { version } from '../component-manifest.json'
import { Jump } from '../src/guide/library/Parts'

export function ChapterLinks() {
  const ref = useRef<HTMLElement>(null)
  const [links, set] = useState<{ id: string; text: string }[]>([])
  useLayoutEffect(() => {
    const host = ref.current?.closest('.sbdocs-content')
    if (!host) return
    const titles = Array.from(host.querySelectorAll('h2:not([data-intro])'))
    set(
      titles.map((el, i) => {
        if (!el.id) el.id = 'intro-' + i
        return { id: el.id, text: el.textContent?.trim() || '' }
      }),
    )
  }, [])
  return (
    <nav ref={ref} className="ds-toc sb-unstyled" aria-label="本页目录">
      <h2 data-intro>本页目录</h2>
      <div>
        {links.map(({ id, text }) => (
          <Jump key={id} to={id}>
            {text}
          </Jump>
        ))}
      </div>
    </nav>
  )
}

export function KijunInstall() {
  const archive = 'kijun-' + version + '.tgz'
  const skill = 'kijun-skill-' + version + '.zip'
  const starter = 'kijun-react-starter-' + version + '.zip'
  return (
    <div className="ds-install sb-unstyled">
      {import.meta.env.PROD ? (
        <div className="ds-downloads">
          <Link variant="primary" href={'./bundle/' + starter} download={starter}>
            <Icon name="Download" />
            下载 React 起步模板
          </Link>
          <Link variant="secondary" href={'./bundle/' + archive} download={archive}>
            <Icon name="Download" />
            下载组件包 {version}
          </Link>
          <Link variant="secondary" href={'./bundle/' + skill} download={skill}>
            <Icon name="Download" />
            下载 Agent Skill
          </Link>
        </div>
      ) : (
        <p>
          开发模式不分发安装包。请在相同版本的静态 Storybook 下载，或先在设计系统仓库运行 npm run verify。
        </p>
      )}
      <CopyBlock label="新项目 · 解压起步模板后执行" lang="sh" code={'npm ci\nnpm run dev'} />
      <CopyBlock
        label="React 19 项目 · 从 npm 安装"
        lang="sh"
        code={
          'npm install --save-exact @douglas-agent/kijun@' + version + '\nnpx --no-install kijun init src'
        }
      />
      <CopyBlock
        label="离线安装 · 将组件包存入 vendor/ 后执行"
        lang="sh"
        code={'npm install ./vendor/' + archive + '\nnpx --no-install kijun init src'}
      />
    </div>
  )
}

const firstExample = `import { useState } from 'react'
import { Button, Notice, Theme } from '@douglas-agent/kijun'
import '@douglas-agent/kijun/kijun.css'

export default function Review({ mode }: { mode: 'light' | 'dark' }) {
  const [visible, setVisible] = useState(false)

  return (
    <Theme mode={mode}>
      <Button variant="primary" onClick={() => setVisible(!visible)}>
        {visible ? '收起摘要' : '审查请求'}
      </Button>
      {visible && (
        <Notice title="申请创建唯一索引" tone="warning">
          payments-api · 生产环境。当前请求尚未获批。
        </Notice>
      )}
    </Theme>
  )
}`
export function GettingStartedDemo() {
  const [visible, setVisible] = useState(false)
  return (
    <div className="ds-first sb-unstyled">
      <div className="ds-stage" data-surface="intro">
        <div>
          <Button variant="primary" onClick={() => setVisible(!visible)}>
            {visible ? '收起摘要' : '审查请求'}
          </Button>
        </div>
        {visible && (
          <Notice title="申请创建唯一索引" tone="warning">
            payments-api · 生产环境。当前请求尚未获批。
          </Notice>
        )}
      </div>
      <CopyBlock code={firstExample} />
    </div>
  )
}
