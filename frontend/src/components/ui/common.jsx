import {useLocale} from '../../app/locale'
import { useEffect, useRef } from 'react'
import { motion } from 'motion/react'
import { PackageOpen, X } from 'lucide-react'

export function Page({ title, description, action, children }) {
  const {t}=useLocale()
  return <motion.main id="main" tabIndex={-1} className="shell interior" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:.24}}>
    <header className="page-heading"><div><h1>{t(title)}</h1><p>{t(description)}</p></div>{action}</header>
    {children}
  </motion.main>
}
export function Empty({ children }) {
  return <div className="empty"><PackageOpen size={28}/><p>{children}</p></div>
}
export function Dialog({ title, onClose, children }) {
  const ref = useRef()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [])
  return <dialog aria-label={title} ref={ref} onCancel={event => { event.preventDefault(); onClose() }} onClick={event => { if (event.target === ref.current) onClose() }}>
    <motion.div className="dialog-inner" initial={{opacity:0,y:6}} animate={{opacity:1,y:0}} transition={{duration:.19}}>
      <div className="dialog-heading"><h2>{title}</h2><button className="icon-button" type="button" aria-label="Yopish" onClick={onClose}><X size={20}/></button></div>
      {children}
    </motion.div>
  </dialog>
}
export function Select({ options, placeholder, ...props }) {
  return <select {...props}>{placeholder && <option value="">{placeholder}</option>}
    {options.map(option => {
      const [value,label] = Array.isArray(option) ? option : [option,option]
      return <option value={value} key={value}>{label}</option>
    })}
  </select>
}
export function Fields({ fields, initial = {}, onSave, submit = 'Saqlash' }) {
  return <form className="form-grid" onSubmit={event => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    for (const {name,type} of fields) values[name] = type === 'number' ? Number(values[name]) : values[name].trim()
    onSave(values)
  }}>{fields.map(({name,label,options,defaultValue,type = 'text',...attrs}) =>
    <label key={name}>{label}{options ?
      <Select required name={name} options={options} placeholder="Tanlang" defaultValue={initial[name] ?? defaultValue ?? ''}/> :
      <input required name={name} type={type} defaultValue={initial[name] ?? defaultValue ?? ''} {...attrs}/>}</label>)}
    <div className="form-actions"><button className="button primary" type="submit">{submit}</button></div>
  </form>
}
