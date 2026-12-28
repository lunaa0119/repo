export const BOOK_ENTRY='./exploration.html?from=book';
export const LEAVES=Object.freeze([
 {tab:'封面',kicker:'SPECIMEN / STONE MU',title:'石殼姆',subtitle:'水在此暫留',plate:'specimen',caption:'一個把碎石背在身上的水循環過程。',copy:'在紫霧與殘骸之間，<br>一小部分水，暫時有了形狀。',small:'翻開這份觀察手冊，認識牠的世界、身體與感知。'},
 {tab:'世界',kicker:'01 / THE WORLD',title:'文明之後，<br>水仍在流動。',plate:'world',caption:'用途已難以辨認的建築碎片，散落在森林地表。',copy:'隕石撞擊後，過了五千萬年。<br>森林包覆著鋼筋水泥，紫色的碘霧瀰漫空氣。',small:'水窪、吸水建材與降雨，讓水在這片環境裡不斷循環。'},
 {tab:'身體',kicker:'02 / THE BODY',title:'柔軟的身體，<br>自己的石殼。',plate:'specimen',caption:'薄膜容納水，觸手則在取放石頭時伸出。',copy:'沒有眼睛，靠觸手摸索並撿起碎石。<br>石頭壓在淡紫透明的薄膜上，減少陽光照射。',small:'牠是可變的液態個體，會順著縫隙與周遭障礙改變形狀。'},
 {tab:'生命',kicker:'03 / THE WATER CYCLE',title:'沒有終點，<br>只有暫留。',plate:'cycle',caption:'吸收、分離、蒸發、微縮；個體是水循環的一部分。',copy:'濕潤時吸水長大，超過容納上限便分離。<br>日照讓水回到空氣；體內低於 100 mL，便微縮休眠。',small:'牠不因老化死亡；總水量有限，個體不能無限增加。雨季到來，微小的身體再次舒展。',control:'life'},
 {tab:'感知',kicker:'04 / SENSING',title:'看不見，<br>也能感受。',plate:'senses',caption:'綠光轉譯濕氣，紫波轉譯真實發生的震動。',copy:'感濕，尋找水分的方向。<br>感震，察覺石頭敲擊與周遭動靜。',small:'第一人稱只有感知；第三人稱則讓你看見棲地。',control:'sense'},
 {tab:'出發',kicker:'05 / ENTER THE HABITAT',title:'從一滴水的<br>位置出發。',plate:'world',caption:'沒有指定任務，走到哪裡，就在手繪圖上留下哪裡。',copy:'移動、找水、拾石、等待雨來。<br>乾旱時找遮蔽，休眠後約三十秒迎來降雨。',small:'W / S 前後 · A / D 轉身<br>V 切換視角 · 滾輪調遠近 · M 收合小地圖',control:'entry'}
]);
export function leafIndex(value){return Math.max(0,Math.min(LEAVES.length-1,Math.trunc(Number(value)||0)));}
export function turnShape(progress,segments=10){
 const p=Math.max(0,Math.min(1,progress)),curl=Math.sin(p*Math.PI)*.42,step=1/segments;
 let x=0,z=0;return Array.from({length:segments},(_,i)=>{const angle=-Math.PI*p+curl*Math.sin((i+.5)/segments*Math.PI);
  const strip={x,z,angle};x+=Math.cos(angle)*step;z-=Math.sin(angle)*step;return strip;});
}
