import Capacitor
import Foundation
import UIKit
import WebKit

/// Spec 029: the publisher page in a WKWebView laid over the app's web view, at the rectangle the
/// client measures (CSS pixels are points). Only https loads here; the system user agent is kept;
/// the default website data store keeps publisher sign-ins across launches.
@objc(ArticleViewPlugin)
public class ArticleViewPlugin: CAPPlugin, CAPBridgedPlugin, WKNavigationDelegate, WKUIDelegate {
    public let identifier = "ArticleViewPlugin"
    public let jsName = "ArticleView"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setRect", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "reload", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "back", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "forward", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "close", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openExternal", returnType: CAPPluginReturnPromise),
    ]

    private var view: WKWebView?
    private var observations: [NSKeyValueObservation] = []
    private var failed = false

    static func allowed(_ url: URL?) -> Bool {
        guard let url = url, url.scheme?.lowercased() == "https", let host = url.host else { return false }
        return !host.isEmpty
    }

    @objc func open(_ call: CAPPluginCall) {
        guard let url = URL(string: call.getString("url") ?? ""), Self.allowed(url) else {
            call.reject("Only https pages open in the frame", "UNSUPPORTED_URL")
            return
        }
        DispatchQueue.main.async {
            self.removeView()
            let config = WKWebViewConfiguration()
            config.websiteDataStore = .default()
            config.allowsInlineMediaPlayback = true
            // No script message handlers: the publisher page cannot reach the app.
            let web = WKWebView(frame: .zero, configuration: config)
            web.navigationDelegate = self
            web.uiDelegate = self
            web.allowsBackForwardNavigationGestures = true
            self.bridge?.viewController?.view.addSubview(web)
            self.view = web
            self.observe(web)
            self.place(call)
            self.failed = false
            web.load(URLRequest(url: url))
            self.emit()
            call.resolve()
        }
    }

    @objc func setRect(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.place(call)
            call.resolve()
        }
    }

    @objc func reload(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.failed = false
            self.view?.reload()
            call.resolve()
        }
    }

    @objc func back(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.view?.canGoBack == true { self.view?.goBack() }
            call.resolve()
        }
    }

    @objc func forward(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.view?.canGoForward == true { self.view?.goForward() }
            call.resolve()
        }
    }

    @objc func close(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.removeView()
            call.resolve()
        }
    }

    @objc func openExternal(_ call: CAPPluginCall) {
        guard let url = URL(string: call.getString("url") ?? ""),
            ["http", "https"].contains(url.scheme?.lowercased() ?? "")
        else {
            call.reject("Only web links open in the browser", "UNSUPPORTED_URL")
            return
        }
        DispatchQueue.main.async {
            UIApplication.shared.open(url)
            call.resolve()
        }
    }

    private func place(_ call: CAPPluginCall) {
        guard let web = view, let app = bridge?.webView else { return }
        let origin = app.frame.origin
        web.frame = CGRect(
            x: origin.x + CGFloat(call.getDouble("x") ?? 0),
            y: origin.y + CGFloat(call.getDouble("y") ?? 0),
            width: CGFloat(call.getDouble("width") ?? 0),
            height: CGFloat(call.getDouble("height") ?? 0))
        web.isHidden = !(call.getBool("visible") ?? true)
    }

    private func observe(_ web: WKWebView) {
        observations = [
            web.observe(\.url) { [weak self] _, _ in self?.emit() },
            web.observe(\.isLoading) { [weak self] _, _ in self?.emit() },
            web.observe(\.canGoBack) { [weak self] _, _ in self?.emit() },
            web.observe(\.canGoForward) { [weak self] _, _ in self?.emit() },
        ]
    }

    private func removeView() {
        observations.forEach { $0.invalidate() }
        observations = []
        view?.stopLoading()
        view?.navigationDelegate = nil
        view?.uiDelegate = nil
        view?.removeFromSuperview()
        view = nil
    }

    private func emit() {
        guard let web = view else { return }
        notifyListeners(
            "state",
            data: [
                "url": web.url?.absoluteString ?? "",
                "loading": web.isLoading,
                "canGoBack": web.canGoBack,
                "canGoForward": web.canGoForward,
                "failed": failed,
            ])
    }

    // MARK: WKNavigationDelegate

    public func webView(
        _ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        let isMain = navigationAction.targetFrame?.isMainFrame ?? true
        if !isMain || Self.allowed(navigationAction.request.url) {
            decisionHandler(.allow)
            return
        }
        if let url = navigationAction.request.url, url.scheme != "about" {
            UIApplication.shared.open(url)
        }
        decisionHandler(.cancel)
    }

    public func webView(
        _ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse,
        decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void
    ) {
        // Nothing downloads: a response the view cannot show is dropped.
        decisionHandler(navigationResponse.canShowMIMEType ? .allow : .cancel)
    }

    public func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        failed = false
        emit()
    }

    public func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        emit()
    }

    public func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        fail(error)
    }

    public func webView(
        _ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error
    ) {
        fail(error)
    }

    private func fail(_ error: Error) {
        let ns = error as NSError
        // A cancelled load (a new link, or a policy decision) is not a failure.
        if ns.domain == NSURLErrorDomain && ns.code == NSURLErrorCancelled { return }
        if ns.domain == "WebKitErrorDomain" && ns.code == 102 { return }
        failed = true
        emit()
    }

    // MARK: WKUIDelegate

    public func webView(
        _ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
        for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        // New windows load in the same view.
        if let url = navigationAction.request.url {
            if Self.allowed(url) {
                webView.load(navigationAction.request)
            } else if url.scheme != "about" {
                UIApplication.shared.open(url)
            }
        }
        return nil
    }

    public func webView(
        _ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
        initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
        decisionHandler: @escaping (WKPermissionDecision) -> Void
    ) {
        decisionHandler(.deny)
    }
}
