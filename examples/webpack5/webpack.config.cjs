const path = require("path");
const WorkerUrlPlugin = require('worker-url/plugin');

module.exports = {
    mode: "development",
    entry: path.resolve(__dirname, "./public/index.html"),
    experiments: { html: true },
    output: {
        filename: "[name].[fullhash:8].js",
        htmlFilename: "index.html",
        path: path.resolve(__dirname, "./dist"),
    },
    resolve: {
        extensions: ['.js', '.jsx', '.ts', '.tsx'],

        // ! webpack5 no longer provides built-in polyfills for Node.js dependencies. 
        alias: {
            "os": false,
            "child_process": false,
            "worker_threads": false
        }
    },
    module: {
        rules: [
            {
                test: /\.(ts|js)x?$/,
                use: {
                    loader: 'babel-loader',
                    options: {
                        presets: [
                            "@babel/preset-env",
                            ["@babel/preset-react", { runtime: "automatic" }],
                            "@babel/preset-typescript",
                        ],
                    },
                },
                exclude: /node_modules/
            },
        ]
    },
    plugins: [
        new WorkerUrlPlugin(),
    ],
    devServer: {
        allowedHosts: 'all',
        host: '0.0.0.0',
        port: 8080
    }
};
