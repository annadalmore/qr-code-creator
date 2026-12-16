import { useState } from 'react'
import { Reader } from './Reader'
import { Batch } from './Batch'
import type { useLibrary } from './library'
import type { QrOptions } from './lib/qr'
type Library = ReturnType<typeof useLibrary>
const tabs = ['Histórico', 'Favoritos', 'Ler QR', 'Gerar em lote']
export function Tools({
  lib,
  opts,
  logo,
  load,
}: {
  lib: Library
  opts: QrOptions
  logo: HTMLImageElement | null
  load: (item: Library['items'][number]) => void
}) {
  const [tab, show] = useState(-1)
  const list = lib.items.filter((x) => tab === 0 || x.star)
  return (
    <aside className="toolbox">
      <div className="qrrow">
        {tabs.map((t, i) => (
          <button
            key={t}
            className={tab === i ? 'btn primary' : 'btn ghost'}
            aria-expanded={tab === i}
            onClick={() => show(tab === i ? -1 : i)}
          >
            {t}
          </button>
        ))}
      </div>
      {lib.notice && <p role="alert">{lib.notice}</p>}
      {tab >= 0 && (
        <div className="panel">
          {tab === 2 ? (
            <Reader />
          ) : tab === 3 ? (
            <Batch opts={opts} logo={logo} />
          ) : (
            <div className="qrtools">
              <small>
                Últimos 30 downloads individuais e favoritos neste navegador.
                Senhas de rede e logos ficam de fora.
              </small>
              {!list.length && (
                <p>
                  {tab
                    ? 'Marque um código como favorito para reutilizar.'
                    : 'Baixe um código para vê-lo aqui.'}
                </p>
              )}
              {list.map((item, i) => (
                <div className="qrrow" key={i}>
                  <button
                    className="entry"
                    onClick={() => {
                      load(item)
                      show(-1)
                    }}
                  >
                    <strong>{item.type.toUpperCase()}</strong> · {item.title}
                  </button>
                  <button
                    className="btn ghost"
                    onClick={() =>
                      lib.save(
                        lib.items.map((x) =>
                          x === item ? { ...x, star: !x.star } : x,
                        ),
                      )
                    }
                  >
                    {item.star ? '★ Desfavoritar' : '☆ Favoritar'}
                  </button>
                  <button
                    className="btn ghost"
                    onClick={() =>
                      lib.save(lib.items.filter((x) => x !== item))
                    }
                  >
                    Excluir
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </aside>
  )
}
