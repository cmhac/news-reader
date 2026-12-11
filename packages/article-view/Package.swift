// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "NewsReaderArticleView",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "NewsReaderArticleView",
            targets: ["ArticleViewPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../apps/client/ios/App/CapApp-SPM/symlinks/capacitor-ios")
    ],
    targets: [
        .target(
            name: "ArticleViewPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios")
            ],
            path: "ios/Sources/ArticleViewPlugin")
    ]
)
