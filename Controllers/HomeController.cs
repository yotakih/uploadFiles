using System.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using test_upload_files.Models;

namespace test_upload_files.Controllers;

public class HomeController : Controller
{
    public IActionResult Index()
    {
        return View();
    }

    public IActionResult Privacy()
    {
        return View();
    }

    [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
    public IActionResult Error()
    {
        return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
    }

    // 1ファイルずつ受け取る非同期エンドポイント
    [HttpPost]
    public async Task<IActionResult> UploadSingleFile(IFormFile uploadedFile, string description)
    {
        if (uploadedFile == null || uploadedFile.Length == 0)
        {
            return BadRequest("ファイルが選択されていません。");
        }

        try
        {
            // TODO: EF Coreなどを利用したデータベースへの永続化処理
            // 例: var entity = new FileRecord { FileName = uploadedFile.FileName, Description = description };
            // _dbContext.FileRecords.Add(entity);
            // await _dbContext.SaveChangesAsync();

            // TODO: 実際のストレージ（サーバー内ディレクトリ等）へのファイル保存処理
            
            // 成功した場合は HTTP 200 OK を返す
            return Ok(new { message = "アップロード成功" });
        }
        catch (System.Exception ex)
        {
            // サーバーエラーの場合は HTTP 500 等を返す（jQueryのcatchブロックがトリガーされます）
            return StatusCode(500, "サーバー内部でエラーが発生しました。");
        }
    }

    // すべてのファイル送信が完了した後に呼ばれるメインの処理
    [HttpPost]
    public IActionResult CompleteProcess(string SomeMainData)
    {
        // 最終的な状態更新や画面遷移を行う
        // ...

        return RedirectToAction("SuccessPage"); // 完了画面へリダイレクトなど
    }
}
