export function sendNotification(title: string, body: string, tag = "clovork-timer") {
  if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
    const options: NotificationOptions = {
      body,
      icon: "/clovork.png",
      tag,
    }
    try {
      new Notification(title, options)
    } catch {
      // Some platforms (notably Android Chrome) throw from the constructor
      // and require showing the notification via the service-worker
      // registration instead.
      navigator.serviceWorker?.ready
        .then((registration) => registration.showNotification(title, options))
        .catch(() => {})
    }
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === "undefined" || !("Notification" in window)) return "denied"
  if (Notification.permission === "granted") return "granted"
  if (Notification.permission === "denied") return "denied"
  return Notification.requestPermission()
}
