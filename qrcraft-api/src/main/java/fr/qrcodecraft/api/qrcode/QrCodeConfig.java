package fr.qrcodecraft.api.qrcode;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(QrCodeProperties.class)
public class QrCodeConfig {

}
