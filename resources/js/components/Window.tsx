interface WindowProps {
  src: string | null
  /** 5:4 for the post page; 4:5 (the default) for lists. */
  wide?: boolean
  className?: string
}

/** A cover seen through the Oriel window; a post with no cover shows the bare window and its two mullions. */
export default function Window({ src, wide = false, className }: WindowProps) {
  const classes = [wide ? 'window-wide' : 'window', className].filter(Boolean).join(' ')
  return (
    <div className={classes}>
      {src ? (
        <img src={src} alt="" loading="lazy" />
      ) : (
        <>
          <span className="mullion" />
          <span className="mullion" />
        </>
      )}
    </div>
  )
}
