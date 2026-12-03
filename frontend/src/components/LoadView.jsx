import {useEffect,useRef,useState} from 'react'
import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'

const crateColors=[0xc59f74,0x76a8bb,0x94ae85,0xb696b3,0xc9b771,0x82b3a4]
export default function LoadView({dims,plan}){
  const mount=useRef(null),[error,setError]=useState(false)
  const {length,width,height}=dims
  useEffect(()=>{
    const target=mount.current
    if(!target)return
    let renderer
    try {renderer=new THREE.WebGLRenderer({antialias:true,alpha:true})}catch{setError(true);return}
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1,.01,500)
    renderer.setPixelRatio(Math.min(devicePixelRatio,2))
    target.appendChild(renderer.domElement)
    const controls=new OrbitControls(camera,renderer.domElement)
    const scale=Math.max(length,width,height)
    controls.target.set(length/2,height*.34,width/2)
    camera.position.set(length/2+scale*.8,scale*.72,width/2+scale*.95)
    controls.minDistance=scale*.15
    controls.maxDistance=scale*4
    controls.update()
    const deck=Math.min(width*.09,.18),tireRadius=Math.min(width*.17,.45),wheelY=-deck-tireRadius*.8
    const material=(color,metalness=0,roughness=.65)=>new THREE.MeshStandardMaterial({color,metalness,roughness})
    function panel(a,b,c,x,y,z,color){
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(a,b,c),material(color,.4))
      mesh.position.set(x,y,z);scene.add(mesh)
    }
    panel(length,deck,width,length/2,-deck/2,width/2,0x637581)
    panel(length*.92,deck,width*.52,length*.52,-deck*1.5,width/2,0x354451)
    panel(deck,height,width,0,height/2,width/2,0x9aa5ab)
    const shell=new THREE.BoxGeometry(length,height,width)
    const frame=new THREE.LineSegments(new THREE.EdgesGeometry(shell),new THREE.LineBasicMaterial({color:0x9fb8bb}))
    frame.position.set(length/2,height/2,width/2);scene.add(frame);shell.dispose()
    for(const fraction of [.69,.79,.89])for(const z of [0,width]){
      const tire=new THREE.Mesh(new THREE.CylinderGeometry(tireRadius,tireRadius,width*.14,20),material(0x242a31))
      tire.rotation.x=Math.PI/2;tire.position.set(length*fraction,wheelY,z);scene.add(tire)
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(tireRadius*.48,tireRadius*.48,width*.15,14),material(0xa9b3b7,.7))
      hub.rotation.copy(tire.rotation);hub.position.copy(tire.position);scene.add(hub)
    }
    scene.add(new THREE.HemisphereLight(0xfff9eb,0x69798d,2))
    const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(3,10,7);scene.add(sun)
    const transform=new THREE.Object3D()
    function batch(boxes,palletBases){
      if(!boxes.length)return
      const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material(0xffffff),boxes.length)
      boxes.forEach((p,i)=>{
        const skid=p.kind==='pallet'?Math.min(.13,p.h*.24):0
        const boxHeight=palletBases?skid:p.h-skid
        transform.scale.set(p.a*.985,boxHeight*.99,p.b*.985)
        transform.position.set(p.x+p.a/2,p.z+(palletBases?0:skid)+boxHeight/2,p.y+p.b/2)
        transform.updateMatrix()
        mesh.setMatrixAt(i,transform.matrix)
        mesh.setColorAt(i,new THREE.Color(palletBases?0x806047:crateColors[p.type%crateColors.length]))
      })
      scene.add(mesh)
    }
    batch(plan.boxes,false);batch(plan.boxes.filter(b=>b.kind==='pallet'),true)
    function draw(){renderer.render(scene,camera)}
    const resize=new ResizeObserver(()=>{
      const {width:w,height:h}=target.getBoundingClientRect()
      if(w&&h){renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();draw()}
    })
    resize.observe(target);controls.addEventListener('change',draw)
    return ()=>{resize.disconnect();controls.dispose();scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()});renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove()}
  },[length,width,height,plan])
  return error?<p role="status">WebGL mavjud emas. Yuqoridagi 2D ko‘rinish tugmasini tanlang.</p>:<div ref={mount} className="load-view" aria-label="3D kuzov va yuklar"/>
}
