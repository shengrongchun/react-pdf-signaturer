import * as React from "react";
import "./index.less";
import { initSignCanvasSize } from "../../../util/canvasTool";
import { DEFAULT_SCALE_VALUE } from "../../constants/index";
import loadingGif from "../../assets/loading.gif";

interface Props {
  showSignWritePannel: () => void;
  deleteSignInCanvas: () => void;
  uploadPdf: (e: any) => Promise<void>;
  downloadPdf: () => any;
  pdfViewerRef: any;
}

const PDFControl = React.memo((props: Props) => {
  const [pdfScale, setPdfScale] = React.useState<any>(DEFAULT_SCALE_VALUE);
  const { pdfViewerRef, showSignWritePannel, deleteSignInCanvas, downloadPdf } =
    props;

  // 重新设置pdf尺寸
  const setPdfView = (scaleValue: number) => {
    pdfViewerRef.current.currentScaleValue = scaleValue;
    setPdfScale(scaleValue);
    initSignCanvasSize();
  };
  const [loading, setLoading] = React.useState(false);
  const onConfirm = async () => {
    const buffer = await downloadPdf();
    if (buffer) {
      // 转换为 File 对象
      const file = new File(
        [buffer], // 将 ArrayBuffer 放入数组
        "contract.pdf", // 设置文件名（含扩展名）
        { type: "application/pdf" } // 明确 MIME 类型
      );
      const formData = new FormData();
      formData.append("file", file);
      formData.append("dir", "contract");
      try {
        setLoading(true);
        const res = await fetch("/api/admin/sys-file/uploadForApp", {
          method: "POST",
          body: formData,
        }).then((response) => {
          if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
          }
          return response.json();
        });
        console.log("结果", res);
        if (typeof wx !== undefined) {
          console.log("wx", wx);
          wx.miniProgram.navigateBack({
            delta: 1,
          });
          wx.miniProgram.postMessage({ data: res });
        }
        setLoading(false);
      } catch (error) {
        setLoading(false);
        console.error(error);
      }
    }
  };

  return (
    <div className="pdf-tool-wrap">
      {loading && (
        <div className="loading">
          <img src={loadingGif}></img>
        </div>
      )}
      <ul className="tool-btns">
        <li onClick={deleteSignInCanvas}>清除</li>
        <li onClick={showSignWritePannel} className="sign">
          签名
        </li>
        <li onClick={onConfirm} className="confirm">
          确认
        </li>
      </ul>
    </div>
  );
});

export default PDFControl;
