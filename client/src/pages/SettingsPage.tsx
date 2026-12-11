import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardBody, CardHeader } from '../components/ui/Card'
import { useTheme } from '../hooks/useTheme'

export function SettingsPage() {
  const { theme, toggleTheme } = useTheme()
  const [notifications, setNotifications] = useState(true)
  const [autoSpeak, setAutoSpeak] = useState(false)

  return (
    <div className="space-y-6">
      <div>
        <span className="eyebrow-label">PREFERENCES</span>
        <h1 className="font-serif-display mt-1 text-3xl text-heading">
          Settings
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader title="Workspace preferences" />
          <CardBody className="space-y-4 text-sm">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-subtle p-3.5">
              <div>
                <p className="font-semibold text-heading">Dark mode theme</p>
                <p className="text-xs text-muted">
                  Switch between warm cream light mode and forest dark mode
                </p>
              </div>
              <input
                type="checkbox"
                checked={theme === 'dark'}
                onChange={toggleTheme}
                className="h-4 w-4 accent-green"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-subtle p-3.5">
              <div>
                <p className="font-semibold text-heading">
                  Workspace notifications
                </p>
                <p className="text-xs text-muted">
                  Show reminders for lab report reviews &amp; daily meal plans
                </p>
              </div>
              <input
                type="checkbox"
                checked={notifications}
                onChange={(e) => setNotifications(e.target.checked)}
                className="h-4 w-4 accent-green"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-subtle p-3.5">
              <div>
                <p className="font-semibold text-heading">
                  Voice assistant auto-speak
                </p>
                <p className="text-xs text-muted">
                  Read AI Nutritionist answers aloud when available
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoSpeak}
                onChange={(e) => setAutoSpeak(e.target.checked)}
                className="h-4 w-4 accent-green"
              />
            </label>

            <Link to="/profile" className="btn-secondary-cream">
              Edit Health Profile &amp; Allergies →
            </Link>
          </CardBody>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader title="Privacy &amp; data" />
          <CardBody className="space-y-3 text-xs text-muted">
            <p>
              Your nutrition scans, laboratory markers, meal plans, and feedback
              corrections are stored per-user in MongoDB.
            </p>
            <p>
              External LLM processing in AI Chat is disabled by default and only
              runs when you explicitly check the consent box.
            </p>
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
