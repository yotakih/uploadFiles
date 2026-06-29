window.UploadFiles = window.UploadFiles || {};

// ==========================================
// モーダル制御用モジュール
// ==========================================
UploadFiles.modal = {
    $modalEl: null,
    modalInstance: null,

    // モーダルの初期化と表示
    show: function (totalFiles) {
        this.$modalEl = document.getElementById('uploadProgressModal');
        
        // Bootstrap 5 の作法でインスタンスを取得または作成
        this.modalInstance = bootstrap.Modal.getOrCreateInstance(this.$modalEl);
        
        // 初期状態にリセット
        this.update(0, totalFiles);
        this.modalInstance.show();
    },

    // プログレスバーとテキストの更新
    update: function (current, total) {
        let percentage = total === 0 ? 0 : Math.round((current / total) * 100);
        
        $('#progressStatusText').text(`送信中... (${current} / ${total} ファイル完了)`);
        $('#uploadProgressBar')
            .css('width', `${percentage}%`)
            .attr('aria-valuenow', percentage)
            .text(`${percentage}%`);
    },

    // モーダルの非表示
    hide: function () {
        if (this.modalInstance) {
            this.modalInstance.hide();
        }
    }
};

UploadFiles.func = {
    // デフォルトの設定値（Razor側から渡されなかった場合のフォールバック）
    config: {
        uploadUrl: '/Home/UploadSingleFile',
        maxFileSize: 10 * 1024 * 1024,
        messages: {
            noFile: 'ファイルを選択してください。',
            fileTooLarge: 'ファイルサイズは10MB以下にしてください。',
            noDesc: '補足情報を入力してください。',
            duplicateDesc: '補足情報の内容が他の入力と重複しています。',
            missingRequired: '以下の必須項目が設定されていません： {0}',
            networkError: 'ファイルの送信中にエラーが発生しました。画面を再読み込みします。'
        }
    },

    showError: function($element, message) {
        $element.addClass('is-invalid');
        $element.siblings('.invalid-feedback').text(message);
    },

    // 全体エラーの表示
    showGlobalError: function(message) {
        $('#globalError').text(message).removeClass('d-none');
    },

    clearErrors: function() {
        $('.is-invalid').removeClass('is-invalid');
        $('.invalid-feedback').text('');
        $('#globalError').addClass('d-none').text('');
    },

    upload: async function() {
        const self = UploadFiles.func;
        const cfg = self.config; // 設定値へのアクセスを短縮
        
        self.clearErrors();

        let isValid = true;
        let uploadQueue = [];
        let descSet = new Set(); 

        // バリデーション実行
        $('.file-group').each(function () {
            let $fileInput = $(this).find('.target-file');
            let $descInput = $(this).find('.target-desc');
            
            let file = $fileInput[0].files.length > 0 ? $fileInput[0].files[0] : null;
            let desc = $descInput.val().trim();
            
            let hasErrorInGroup = false;

            // Razorから渡されたメッセージ (cfg.messages) を使用
            if (!file) {
                self.showError($fileInput, cfg.messages.noFile);
                isValid = false;
                hasErrorInGroup = true;
            } else if (file.size > cfg.maxFileSize) {
                self.showError($fileInput, cfg.messages.fileTooLarge);
                isValid = false;
                hasErrorInGroup = true;
            }

            if (!desc) {
                self.showError($descInput, cfg.messages.noDesc);
                isValid = false;
                hasErrorInGroup = true;
            } else if (descSet.has(desc)) {
                self.showError($descInput, cfg.messages.duplicateDesc);
                isValid = false;
                hasErrorInGroup = true;
            } else {
                descSet.add(desc); 
            }

            if (!hasErrorInGroup) {
                uploadQueue.push({ file: file, description: desc });
            }
        });

        // ------------------------------------------
        // 2. 全体チェック (必須リストの網羅性チェック)
        // ------------------------------------------
        // 個別エラーがない場合のみ全体チェックを実施
        if (isValid && cfg.requiredDescriptions && cfg.requiredDescriptions.length > 0) {
            let missingItems = [];

            // Razorから渡された必須リストをループし、入力されたSetに含まれているか確認
            for (let requiredDesc of cfg.requiredDescriptions) {
                if (!descSet.has(requiredDesc)) {
                    missingItems.push(requiredDesc);
                }
            }

            // 1つでも不足があれば全体エラーを表示
            if (missingItems.length > 0) {
                isValid = false;
                // {0} を不足している項目のカンマ区切り文字列に置換
                let errorMsg = cfg.messages.missingRequired.replace('{0}', missingItems.join('、'));
                self.showGlobalError(errorMsg);
            }
        }

        // 1つでもバリデーションエラーがあれば処理を中断
        if (!isValid || uploadQueue.length === 0) return;

        let $btn = $('#btnSubmitFiles');
        $btn.prop('disabled', true).text('送信中...');
        let hasNetworkError = false;

        // ------------------------------------------
        // モーダルを表示し、全ファイル数を渡す
        // ------------------------------------------
        UploadFiles.modal.show(uploadQueue.length);

        for (let i = 0; i < uploadQueue.length; i++) {
            let formData = new FormData();
            formData.append('uploadedFile', uploadQueue[i].file);
            formData.append('description', uploadQueue[i].description);

            try {
                await $.ajax({
                    url: cfg.uploadUrl, // Razorから渡されたURLを使用
                    type: 'POST',
                    data: formData,
                    processData: false,
                    contentType: false
                });
                // ------------------------------------------
                // 1ファイル成功するごとにプログレスバーを更新
                // ------------------------------------------
                UploadFiles.modal.update(i + 1, uploadQueue.length);
            } catch (error) {
                console.error('Upload failed:', error);
                // エラー時はモーダルを閉じてからアラート＆リロード
                UploadFiles.modal.hide();
                alert(cfg.messages.networkError);
                hasNetworkError = true;
                location.reload(); 
                return;
            }
        }

        // 全て成功した場合
        if (!hasNetworkError) {
            // UX向上のため、100%の表示を少しだけ見せてからPOSTする
            setTimeout(() => {
                UploadFiles.modal.hide();
                $('#mainForm').submit();
            }, 2000); 
        }
    },

    // options引数を追加し、jQueryのextendでデフォルト設定を上書きする
    init: function(options) {
        // 第1引数に true を指定することで、ネストされたオブジェクト(messages等)もディープコピーでマージします
        $.extend(true, this.config, options);

        $('#btnSubmitFiles').on('click', function(e) {
            e.preventDefault(); 
            UploadFiles.func.upload();
        });
    }
};