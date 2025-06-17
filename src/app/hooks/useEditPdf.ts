import * as React from "react";
import { ISignPosition } from "MyTypes";
import { genSignInitState, createImage, isPC, noop } from "../../util/help";
import { PDFDocument } from "pdf-lib";

const { useCallback, useState } = React;

export const useEditPdf = (
  curPdfCanvas: HTMLCanvasElement,
  isPdfEndLoadRef: React.MutableRefObject<boolean>
) => {
  const [selectSign, saveSelectSign] = useState<ISignPosition | undefined>();
  const [signList, updateSignList] = useState<ISignPosition[]>([]);
  const [pdfReadBuffer, savePdfReadBuffer] = useState<ArrayBuffer | null>(null);
  // 添加签名
  const addSignInCanvas = useCallback(
    (signSrc: string, w: number, h: number) => {
      if (!curPdfCanvas) return;
      const image = createImage(signSrc);
      const signPosition = genSignInitState() as ISignPosition;
      signPosition.y = curPdfCanvas.height - 450;
      // let newSignList = [...signList];
      // newSignList.push({
      //   ...signPosition,
      //   image,
      //   pdfCanvas: curPdfCanvas,
      //   signSrc,
      //   w,
      //   h,
      //   pageIndex: +(curPdfCanvas.getAttribute("pageindex") as string),
      //   signType: "image",
      // });
      updateSignList([
        {
          ...signPosition,
          image,
          pdfCanvas: curPdfCanvas,
          signSrc,
          w,
          h,
          pageIndex: +(curPdfCanvas.getAttribute("pageindex") as string),
          signType: "image",
        },
      ]);
    },
    [signList, curPdfCanvas, selectSign]
  );
  // 删除签名
  const deleteSignInCanvas = useCallback(() => {
    const deleteSignList = signList.filter((sign) => {
      if (selectSign) {
        const isDelete = sign.id === selectSign.id;
        if (isDelete) {
          return !isDelete;
        }
        return sign.signType !== "rectTool";
      }
      return false;
    });
    updateSignList(deleteSignList);
  }, [selectSign, signList]);
  // 下载pdf
  const downloadPdf = useCallback(async () => {
    if (!signList.length) return;
    const newPdfDoc = await PDFDocument.load(pdfReadBuffer as ArrayBuffer);
    const pagesProcesses = newPdfDoc.getPages().map(async (page, pageIndex) => {
      const { width, height } = page.getSize();
      const signs = signList.filter((sign) => sign.pageIndex === pageIndex);
      const drawIntoPageTask = signs.map(async (sign) => {
        let { signSrc, x, y, w, h, pdfCanvas } = sign;
        const scale = pdfCanvas.width / width;
        const ex = x / scale;
        const ey = y / scale;
        try {
          let img = await newPdfDoc.embedPng(signSrc as string);
          return () =>
            page.drawImage(img, {
              x: ex,
              y: height - ey - h / scale,
              width: w / scale,
              height: h / scale,
            });
        } catch (e) {
          return noop;
        }
      });
      const drawProcesses = await Promise.all(drawIntoPageTask);
      drawProcesses.forEach((p) => p());
    });
    await Promise.all(pagesProcesses);
    const pdfBytes = await newPdfDoc.save();
    return pdfBytes;
    // download(pdfBytes, "download", "application/pdf");
  }, [pdfReadBuffer, signList]);
  // 上传pdf
  const uploadPdf = useCallback(async (e: any) => {
    if (e.target.files) {
      const file = e.target.files[0];
      const arrayBuffer = await file.arrayBuffer();
      savePdfReadBuffer(arrayBuffer);
      isPdfEndLoadRef.current = false;
    }
  }, []);
  // 设置 arrayBuffer
  const setPdfArrayBuffer = async () => {
    const params = new URLSearchParams(location.search || "");
    const url = params.get("url");
    if (!url) {
      console.error("pdf链接无效");
      return;
    }
    try {
      const response = await fetch(
        "http://localhost:3009/pdfSign/contract/stream",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url }),
        }
      );
      if (!response.ok) {
        throw new Error(`Server responded with ${response.status}`);
      }
      // 关键步骤：使用ReadableStream处理大文件
      const reader = response?.body?.getReader();
      if (!reader) return;
      const chunks = [];
      let receivedLength = 0;

      while (true) {
        const { done, value } = (await reader?.read()) || {};
        if (done) break;
        chunks.push(value);
        receivedLength += value.length;
      }
      // 合并为ArrayBuffer
      const pdfBuffer = new Uint8Array(receivedLength);
      let position = 0;
      for (const chunk of chunks) {
        pdfBuffer.set(chunk, position);
        position += chunk.length;
      }
      savePdfReadBuffer(pdfBuffer.buffer);
      isPdfEndLoadRef.current = false;
    } catch (error) {
      throw error;
    }
  };
  return {
    addSignInCanvas,
    deleteSignInCanvas,
    downloadPdf,
    uploadPdf,
    saveSelectSign,
    signList,
    updateSignList,
    pdfReadBuffer,
    setPdfArrayBuffer,
  };
};
