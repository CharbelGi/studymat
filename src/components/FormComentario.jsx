import { useState } from 'react'
import { imagenesActivas } from '../config/cloudinary.js'
import { guardarComentario } from '../data/comentariosRepository.js'
import { guardarImagenPendiente } from '../modules/imagenes/imagenesRepository.js'
import { useSesion } from '../sesion/useSesion.js'
 
export default function FormComentario({ ciudadId }) {
  const { usuario } = useSesion()
  const [texto, setTexto] = useState('')
  const [nombre, setNombre] = useState(() => localStorage.getItem('nombreInvitado') ?? '')
  const [foto, setFoto] = useState(null)
 
  if (!usuario) {
    return <div className="alert alert-secondary">Abre la app con internet una vez para poder comentar.</div>
  }
 
  function enviar(evento) {
    evento.preventDefault()
    // Invitado: el nombre que escribió. Google: el nombre de su cuenta.
    const autor = usuario.isAnonymous ? nombre.trim() : usuario.displayName
    if (usuario.isAnonymous) localStorage.setItem('nombreInvitado', autor)
    
            const id = guardarComentario({
      usuario,
      nombre: autor,
      ciudadId,
      texto: texto.trim(),
      conImagen: Boolean(foto),
    })
    // MÓDULO OPCIONAL: la foto espera en IndexedDB hasta que haya red
    if (foto) guardarImagenPendiente(id, foto)
 
    evento.currentTarget.reset()
    setTexto('')
    setFoto(null)
  }
 
  return (
    <form className="card card-body mb-3" onSubmit={enviar}>
      {usuario.isAnonymous && (
        <input
          className="form-control mb-2"
          placeholder="Tu nombre"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          required
          maxLength={40}
        />
      )}
      <textarea
        className="form-control mb-2"
        placeholder="¿Cómo está el clima?"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        required
        maxLength={500}
      />
      {imagenesActivas && (
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="form-control mb-2"
          onChange={(e) => setFoto(e.target.files[0] ?? null)}
        />
      )}
      <button className="btn btn-primary">Comentar</button>
    </form>
  )
}
