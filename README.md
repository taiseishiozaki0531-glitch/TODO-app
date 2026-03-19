# TODOアプリ（ビルド不要）

Node.js無しでも動く、シンプルなTODOアプリです。ブラウザの `localStorage` に保存します。

## 起動方法（Ruby）

```bash
cd "/Users/shiozakitaisei/Desktop/Vibe Coding/Test 2 TODO"
ruby -run -e httpd . -p 5173
```

ブラウザで `http://localhost:5173` を開いてください。

## 機能

- 追加 / 完了切替 / 編集（ダブルクリック） / 削除
- 重要度（高・中・低）を設定し、色で表示・変更
- 重要度で整理（高→中→低）ボタン
- ドラッグ&ドロップで並び替え（表示中のリスト内で順序を保存）
- フィルター（すべて / 未完了 / 完了）
- 完了をまとめて削除
- 自動保存（localStorage）

# TODO-app
