export function sendNotification(title: string, body: string, tag = "clovork-timer") {
  if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
    const options: NotificationOptions = {
      body,
      icon: "/clovork.png",
      tag,
      // Read by the service worker when the notification is tapped
      data: { url: "/timer" },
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
