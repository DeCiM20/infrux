k=$(uname -r)
a=$(uname -m)
u=$(awk '{print int($1)}' /proc/uptime)
m=$(awk '/^MemTotal:/{t=$2*1024} /^MemAvailable:/{av=$2*1024} /^MemFree:/{f=$2*1024} END{if(!av)av=f; printf "%d %d", t, av}' /proc/meminfo)
c=$(awk '/^cpu /{idle=$5+$6; tot=0; for(i=2;i<=NF;i++) tot+=$i; printf "%d %d", tot, idle; exit}' /proc/stat)
n=$(awk -F: 'NR>2{iface=$1; gsub(/^[ \t]+|[ \t]+$/, "", iface); if(iface!="lo"){split($2, a, " "); rx+=a[1]; tx+=a[9]}} END{printf "%.0f %.0f", rx, tx}' /proc/net/dev)
d=$(df -k -P / | awk 'NR==2{printf "%.0f %.0f %.0f %s", $2*1024, $3*1024, $4*1024, $6}')
set -- $m $c $n $d
printf '{"kernel":"%s","arch":"%s","uptime":%s,"memTotal":%s,"memAvail":%s,"cpuTot":%s,"cpuIdle":%s,"rx":%s,"tx":%s,"diskTot":%s,"diskUsed":%s,"diskAvail":%s,"mount":"%s"}\n' "$k" "$a" "$u" "$1" "$2" "$3" "$4" "$5" "$6" "$7" "$8" "$9" "${10}"
