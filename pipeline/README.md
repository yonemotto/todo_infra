# GitHub Actions CI/CD Pipeline

このディレクトリにはTodoAPI Infrastructure用のGitHub Actionsワークフローが含まれています。

## 📋 パイプライン概要

### プルリクエスト作成時 (`pull-request.yml`)
- **インフラ変更計画の確認**: Terraformプランの実行と変更内容の表示
- **OpenAPI静的解析**: OpenAPI仕様書の検証とリンティング
- **アプリ静的解析**: ESLint、セキュリティ監査、複雑度解析
- **アプリテスト実行**: ユニットテストとカバレッジ解析

### プルリクエスト承認時 (`terraform-deploy.yml`)
- **Lambdaコードのビルドとパッケージング**: 本番用Lambda関数のビルド
- **インフラ変更のデプロイ**: Terraformモジュールの順次デプロイ
- **Lambdaデプロイ**: Lambda関数コードの更新
- **E2Eテスト**: デプロイ済みインフラでの統合テスト
- **APIドキュメント公開**: GitHub Pagesへの自動デプロイ

### 専用ワークフロー
- **Lambda専用デプロイ** (`lambda-deploy.yml`): Lambda関数のみの個別デプロイ
- **APIドキュメント生成** (`api-docs.yml`): OpenAPI仕様書からの静的サイト生成

## 🔧 セットアップ

### 1. GitHub Secrets設定

以下のSecretsをGitHubリポジトリに設定してください：

```
AWS_ACCESS_KEY_ID     # AWSアクセスキーID
AWS_SECRET_ACCESS_KEY # AWSシークレットアクセスキー
```

### 2. GitHub Environments設定

以下のEnvironmentsを作成してください：
- `dev`
- `dev-plan` 
- `dev-destroy`
- `staging`
- `staging-plan`
- `staging-destroy`
- `prod`
- `prod-plan`
- `prod-destroy`

### 3. GitHub Pages設定

1. Settings > Pages > Source: "GitHub Actions"を選択
2. APIドキュメントが自動的に公開されます

## 🚀 使用方法

### プルリクエストワークフロー
```bash
# プルリクエストを作成すると自動的に実行
git checkout -b feature/new-feature
git add .
git commit -m "Add new feature"
git push origin feature/new-feature
# GitHub UIでPR作成
```

### 手動デプロイ
```bash
# GitHub UI > Actions > "Production Deploy" > "Run workflow"
# 環境とオプションを選択して実行
```

### Lambda個別デプロイ
```bash
# GitHub UI > Actions > "Lambda Functions Deploy" > "Run workflow"  
# 環境と対象関数を選択して実行
```

## 📊 モニタリング

### ワークフロー状況確認
- GitHub Actions タブでパイプライン実行状況を確認
- PRコメントでTerraformプランと解析結果を確認
- GitHub Pagesで最新APIドキュメントを確認

### ログとデバッグ
- 各ジョブの詳細ログはGitHub Actionsで確認可能
- AWSリソースの状況はAWS Consoleで確認
- CloudWatch LogsでLambda関数のログを確認

## 🔄 パイプラインフロー

```
PR作成 → 静的解析・テスト → PRコメントでフィードバック
  ↓
PR承認 → インフラデプロイ → E2Eテスト → ドキュメント公開
```

## ⚙️ カスタマイズ

### 環境変数
各ワークフローの`env`セクションで以下をカスタマイズ可能：
- `AWS_REGION`: AWSリージョン
- `TERRAFORM_VERSION`: Terraformバージョン
- `NODE_VERSION`: Node.jsバージョン

### OpenAPIリンティング
`.spectral.yml`ファイルを作成してOpenAPI仕様書のリンティングルールをカスタマイズ可能

### ESLint設定
`lambda/.eslintrc.js`でコード品質ルールをカスタマイズ可能

## 🛠️ トラブルシューティング

### よくある問題
1. **AWS認証エラー**: Secretsが正しく設定されているか確認
2. **Terraformエラー**: バックエンドステート設定を確認
3. **Lambda実行エラー**: CloudWatch Logsでエラー詳細を確認
4. **テストエラー**: ローカル環境でのテスト実行を確認

### サポート
- GitHub Issues: バグ報告や機能要求
- Actions logs: 詳細なエラー情報とデバッグ情報